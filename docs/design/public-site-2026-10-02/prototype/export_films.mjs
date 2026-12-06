import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(fileURLToPath(import.meta.url)),pack=path.dirname(dir);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const records=[];
for(const [kind,length] of [['home',4.8],['loader',3.2]]){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto('http://127.0.0.1:4180/motion-film-'+kind+'.html');await page.evaluate(()=>document.fonts.ready);
 const frames=await fs.mkdtemp('/tmp/ds-'+kind+'-frames-'),count=Math.ceil(length*24);
 for(let i=0;i<count;i++){
  const t=i/24;
  await page.evaluate(({kind,t})=>kind==='home'?DSDesign.seekGraphic(document.querySelector('.graphic-home'),t):DSDesign.seekLoader(document.querySelector('.loader'),Math.min(t,1.8)),{kind,t});
  await page.screenshot({path:path.join(frames,String(i).padStart(4,'0')+'.png')});
 }
 const file=path.join(pack,'screens/motion',kind+'-motion-review.mp4');
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate','24','-i',path.join(frames,'%04d.png'),'-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',file]);
 await fs.copyFile(file,path.join(dir,kind+'-motion-review.mp4'));
 await fs.rm(frames,{recursive:true,force:true});await page.close();
 records.push({kind,file:path.relative(pack,file),width:1440,height:900,fps:24,frames:count,seconds:length,notes:kind==='loader'?'1.8s animation followed by 1.4s quiet pending hold; design study, no actual network loading':'Selected cargo-planning composition; deliberate one-shot 4.8s, no audio or operational status'});
 console.log('Exported',kind,length,'seconds');
}
await fs.writeFile(path.join(pack,'MOTION-FILMS.json'),JSON.stringify({status:'design-films-for-review',runtimeUse:'None. These films are review artifacts; production motion uses local SVG/GSAP.',records},null,2)+'\n');
await browser.close();
