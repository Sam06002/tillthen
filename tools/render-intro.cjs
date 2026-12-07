// Run with PLAYWRIGHT_MODULE=/path/to/playwright node tools/render-intro.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  const output=await page.evaluate(async()=>{
   const w=1080,h=1920,duration=18;
   const canvas=document.createElement('canvas');
   canvas.width=w;canvas.height=h;document.body.append(canvas);
   const c=canvas.getContext('2d',{alpha:false});
   function line(x1,y1,x2,y2,col,width){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
   function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=col;c.fill();}
   function render(t){
    const bg=c.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,'#101c16');bg.addColorStop(.55,'#213c2b');bg.addColorStop(1,'#142820');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    const x=540+100*Math.sin(t*.48),y=660+85*Math.cos(t*.39);
    const halo=c.createRadialGradient(x,y,0,x,y,680);
    halo.addColorStop(0,'#8caf5770');halo.addColorStop(.6,'#60854228');halo.addColorStop(1,'#60854200');
    c.fillStyle=halo;c.fillRect(0,0,w,h);
    for(let j=0;j<3;j++){
     c.beginPath();c.ellipse(540,615,350+j*48,133+j*28,-.35+.065*t,0,2*Math.PI);
     c.strokeStyle=['#d5e59951','#c1d38d38','#acbc7728'][j];c.lineWidth=2+j*.2;c.stroke();
    }
    for(let i=0;i<9;i++){
     const a=i*2*Math.PI/9+t*.3;
     dot(540+427*Math.cos(a),615+196*Math.sin(a),2.8+i%3,'#d5e59988');
    }
    const baseY=1510;
    line(270,baseY,810,baseY,'#6c8b6488',3);
    const scene=[3.4,7.4,11.4,14.7,duration+1].findIndex(end=>t<end);
    const fill=540*Math.min(t/14.7,1);
    line(270,baseY,270+fill,baseY,'#dceba5',3);
    [270,405,540,675,810].forEach(p=>dot(p,baseY,7,p<=270+fill?'#dceba5':'#708f69'));
    for(let i=0;i<5;i++){
     c.beginPath();c.roundRect(436+i*48,1710,28,5,3);
     c.fillStyle=i===scene?'#dceba5':'#708f6977';c.fill();
    }
   }
   render(0);const poster=canvas.toDataURL('image/jpeg',.92).split(',')[1];
   const stream=canvas.captureStream(30);
   const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:2600000});
   const chunks=[];
   const video=new Promise((resolve,reject)=>{
    recorder.ondataavailable=e=>chunks.push(e.data);
    recorder.onerror=reject;
    recorder.onstop=()=>{
     const reader=new FileReader();
     reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;
     reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
    };
   });
   recorder.start();
   const start=performance.now();
   await new Promise(resolve=>{
    function tick(now){
     const t=(now-start)/1000;render(Math.min(duration,t));
     if(t>=duration)resolve();else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
   });
   recorder.stop();return {poster,video:await video};
  });
  const dir='app/src/main/assets';
  fs.writeFileSync(dir+'/intro-poster.jpg',Buffer.from(output.poster,'base64'));
  fs.writeFileSync(dir+'/intro.webm',Buffer.from(output.video,'base64'));
  console.log('Rendered silent 1080 × 1920 intro at 30 fps target for up to 18 seconds.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
