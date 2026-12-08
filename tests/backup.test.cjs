const test=require('node:test'), assert=require('node:assert/strict');
const codec=require('../app/src/main/assets/backup.js');
const {decodeCycles,storeCycles}=require('../app/src/main/assets/core.js');
test('Authenticated restore, failure isolation and idempotence',async()=>{
  const payload={schema:2,cycles:[{start:'2026-11-01',payday:'2026-12-01',funds:50000,reserve:0,marks:[],expenses:[]}]};
  const encrypted=await codec.encrypt(payload,'correct horse battery');
  assert.notEqual(await codec.encrypt(payload,'correct horse battery'),encrypted);
  assert.ok(!encrypted.includes('2026-11'));
  const changed=JSON.parse(encrypted);
  changed.ciphertext=(changed.ciphertext[0]==='B'?'A':'B')+changed.ciphertext.slice(1);
  let current='previous';
  const storage={setItem:(k,v)=>{current=v;}};
  async function restore(file,pass){
    const p=await codec.decrypt(file,pass);
    storeCycles(storage,'state',decodeCycles(p.cycles));
  }
  for(const [file,pass] of [[encrypted,'wrong'],[encrypted.slice(0,-15),'correct horse battery'],[JSON.stringify(changed),'correct horse battery']]){
    await assert.rejects(restore(file,pass));assert.equal(current,'previous');
  }
  await restore(encrypted,'correct horse battery');await restore(encrypted,'correct horse battery');
  assert.deepEqual(JSON.parse(current),payload.cycles);
});
