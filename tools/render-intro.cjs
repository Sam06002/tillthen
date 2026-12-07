// Run from the project root: PLAYWRIGHT_MODULE=/path/to/playwright node tools/render-intro.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
const W=720,H=1280;
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
try {
 const page=await b.newPage();
 const result=await page.evaluate(async({W,H})=>{
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;document.body.append(cv);
  const c=cv.getContext('2d');const D=9.4;
  const clamp=n=>Math.max(0,Math.min(1,n));const ease=n=>(n=clamp(n),n*n*(3-2*n));
  const cream='#f8f4e7', grass='#d6e79a', pale='#b6c6ae';
  function txt(s,y,{size=34,font='sans-serif',weight=400,fill=cream}={}){
   c.font=weight+' '+size+'px '+font;c.fillStyle=fill;c.textAlign='center';c.textBaseline='middle';c.fillText(s,W/2,y);
  }
  function shape(x,y,w,h,r,fill,stroke){
   c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}
  }
  function ring(x,y,rx,ry,rot,color,width){
   c.beginPath();c.ellipse(x,y,rx,ry,rot,0,Math.PI*2);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function render(t){
   c.globalAlpha=1;
   const bg=c.createLinearGradient(95,0,650,1280);
   bg.addColorStop(0,'#111e17');bg.addColorStop(.57,'#1b3426');bg.addColorStop(1,'#293d2a');
   c.fillStyle=bg;c.fillRect(0,0,W,H);
   const x=360+Math.sin(t*.48)*62,y=420+Math.cos(t*.41)*32;
   const glow=c.createRadialGradient(x,y,3,x,y,425);
   glow.addColorStop(0,'#71925868');glow.addColorStop(.72,'#48613a44');glow.addColorStop(1,'#26392b00');
   c.fillStyle=glow;c.fillRect(0,0,W,H);
   c.globalAlpha=.16;
   for(let i=0;i<3;i++)ring(360,476,239+i*18,98+i*16,-.32+t*.05,'#cfdfa4',1.15);
   c.globalAlpha=.39;
   for(let i=0;i<10;i++){
    const angle=i*Math.PI/5+t*.21;
    c.beginPath();c.arc(360+Math.cos(angle)*248,473+Math.sin(angle)*135,2.2,0,7);c.fillStyle=grass;c.fill();
   }
   c.globalAlpha=1;
   txt('T I L L   T H E N',114,{size:21,weight:700,fill:pale});
   const scene=t<3?0:t<6.15?1:2, start=[0,3,6.15][scene],end=[3,6.15,D][scene],part=t-start;
   const a=ease((part+.2)/.64)*(scene===2?1:ease((end-t)/.37));
   c.save();c.globalAlpha=a;c.translate(0,(1-ease(part/.9))*18);
   if(scene===0){
    c.font='54px sans-serif';c.textAlign='center';c.fillStyle=grass;c.fillText('?',360,475);
    ring(360,470,72,72,0,'#bbc995a0',1.5);
    txt('How much can you',652,{font:'serif',size:64});
    txt('spend till payday?',724,{font:'serif',size:64});
    txt('WITHOUT GUESSING',839,{size:19,weight:700,fill:pale});
   }else if(scene===1){
    const slide=14*Math.sin(part*.8);
    shape(103,527+slide,514,273,40,'#19352b','#a5bc7999');
    txt('LEFT TO SPEND',585+slide,{size:22,weight:700,fill:pale});
    txt('₹4,200',674+slide,{size:80,weight:700,fill:grass});
    txt('Through the 15th',748+slide,{size:30});
    txt('One amount. One date.',882,{font:'serif',size:44});
   }else{
    shape(310,414,100,100,26,'#d6e79a');
    txt('≋',465,{size:60,weight:700,fill:'#173329'});
    txt('Till Then',663,{font:'serif',size:88});
    txt('Make your money last.',765,{size:32,fill:pale});
   }
   c.restore();
   c.globalAlpha=1;
   [0,1,2].forEach((i)=>shape(309+i*35,1120,19,4,2,i===scene?grass:'#78907780'));
  }
  render(.8);
  const poster=cv.toDataURL('image/jpeg',.9).split(',')[1];
  render(0);
  const parts=[];
  const rec=new MediaRecorder(cv.captureStream(25),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:620000});
  const result=new Promise((ok,fail)=>{rec.ondataavailable=e=>parts.push(e.data);rec.onerror=fail;rec.onstop=async()=>{
   const blob=new Blob(parts,{type:'video/webm'});const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=fail;reader.readAsDataURL(blob);
  };});
  rec.start();
  const started=performance.now();
  await new Promise(ok=>{function tick(time){const seconds=(time-started)/1000;render(Math.min(D,seconds));if(seconds<D)requestAnimationFrame(tick);else ok();}requestAnimationFrame(tick);});
  rec.stop();return {poster,video:await result};
 },{W,H});
 const base='app/src/main/assets';
 fs.writeFileSync(base+'/intro-poster.jpg',Buffer.from(result.poster,'base64'));
 fs.writeFileSync(base+'/intro.webm',Buffer.from(result.video,'base64'));
 console.log('Rendered original silent 9.4-second intro:',fs.statSync(base+'/intro.webm').size,'bytes');
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
