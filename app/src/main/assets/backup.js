'use strict';
// Version 1 authenticates the exact header bytes along with the encrypted payload.
const Backup = (() => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  const limit = 12 * 1024 * 1024;
  const rounds = 600000;
  function encode(bytes) {
    let text = '';
    for(let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(text);
  }
  function decode(text) {
    if(typeof text!=='string'||text.length>limit) throw Error('Invalid backup');
    return Uint8Array.from(atob(text), c=>c.charCodeAt(0));
  }
  async function keyFor(passphrase,salt,usage) {
    const material = await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},material,
      {name:'AES-GCM',length:256},false,[usage]);
  }
  async function encrypt(data,passphrase) {
    const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
    const header=JSON.stringify({format:'Till Then',version:1,kdf:'PBKDF2',hash:'SHA-256',iterations:rounds,
      cipher:'AES-256-GCM',salt:encode(salt),iv:encode(iv)});
    const key=await keyFor(passphrase,salt,'encrypt');
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(header)},key,encoder.encode(JSON.stringify(data)));
    const file=JSON.stringify({header,ciphertext:encode(new Uint8Array(encrypted))});
    if(file.length>limit) throw Error('Backup exceeds the file size limit');
    return file;
  }
  async function decrypt(file,passphrase) {
    if(typeof file!=='string'||file.length>limit) throw Error('Invalid backup size');
    const envelope=JSON.parse(file);
    const h=JSON.parse(envelope.header);
    if(h.format!=='Till Then'||h.version!==1||h.kdf!=='PBKDF2'||h.hash!=='SHA-256'||h.iterations!==rounds||h.cipher!=='AES-256-GCM') throw Error('Unsupported format');
    const salt=decode(h.salt), iv=decode(h.iv);
    if(salt.length!==16||iv.length!==12) throw Error('Invalid header');
    const key=await keyFor(passphrase,salt,'decrypt');
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(envelope.header)},key,decode(envelope.ciphertext));
    return JSON.parse(decoder.decode(plain));
  }
  return {encrypt,decrypt,limit};
})();
if(typeof module==='object') module.exports=Backup;
