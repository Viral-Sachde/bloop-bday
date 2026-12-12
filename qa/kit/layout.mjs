// Every page, 27 screens (folded phone to ultrawide, portrait and landscape), in Chrome, Safari and Firefox engines.
//   node qa/kit/layout.mjs [--base http://localhost:4173] [--engines webkit] [--sizes 390x664,844x390] [--pages /,/tour] [--shots .shots]
// Exit code 1 on any finding.
import * as pw from 'playwright-core';
import { mkdirSync } from 'node:fs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const base=arg('base','http://localhost:4173'), shots=arg('shots');
const pages=arg('pages','/,/tour,/features,/compare,/about,/privacy,/brand,/404.html').split(',');
const ALL='280x653,320x568,360x640,375x667,390x664,393x852,412x915,430x932,568x320,667x375,844x390,932x430,600x960,673x841,744x1133,768x1024,820x1180,1024x768,1180x820,1024x1366,1280x600,1280x720,1366x768,1440x900,1920x1080,2560x1440,3440x1440';
const sizes=arg('sizes',ALL).split(',').map(s=>s.split('x').map(Number));
const engines=arg('engines','chromium,webkit,firefox').split(',');
if(shots)mkdirSync(shots,{recursive:true});
import { check } from './_check.mjs';
const res=[];
for(const en of engines){const b=await pw[en].launch();const jobs=[];for(const s of sizes)for(const p of pages)jobs.push([s,p]);
  await Promise.all(Array.from({length:5},async()=>{for(let j;j=jobs.shift();){const[[w,h],p]=j,touch=w<=1024||(w===1180);
    const o={viewport:{width:w,height:h},hasTouch:touch,deviceScaleFactor:shots?1:1};if(en!=='firefox')o.isMobile=touch;
    const c=await b.newContext(o);const pg=await c.newPage(),errs=[];pg.setDefaultTimeout(60000);
    if(touch)await pg.addInitScript(()=>{window.__touch=1});
    pg.on('console',m=>m.type()==='error'&&errs.push(m.text()));pg.on('pageerror',e=>errs.push(String(e)));pg.on('requestfailed',r=>errs.push('failed '+r.url()));
    let f;try{await pg.goto(base+p,{waitUntil:'load'});await pg.waitForTimeout(500);
      const H=await pg.evaluate(()=>document.body.scrollHeight);for(let y=0;y<H;y+=Math.max(200,h*.5)){await pg.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await pg.waitForTimeout(160)}
      await pg.waitForTimeout(900);f=await pg.evaluate(check);f.push(...new Set(errs.filter(e=>!(p==='/404.html')).map(e=>'console: '+e.slice(0,140))));
      if(shots){await pg.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await pg.waitForTimeout(150);await pg.screenshot({path:`${shots}/${en}-${w}x${h}${p.replace(/\W+/g,'_')}.png`,fullPage:true})}
    }catch(e){f=['audit-failed: '+String(e).slice(0,150)]}
    res.push({en,w,h,p,f});await c.close()}}));await b.close()}
const g={};for(const r of res)for(const m of r.f){const k=r.p+' | '+m.replace(/ by \d+$/,'').replace(/[\d.]+px$/,'').replace(/^(section-shrunk): \d+%/,'$1:');(g[k]??=[]).push(r.en[0]+r.w+'x'+r.h+(/section-shrunk/.test(m)?'='+m.match(/\d+%/)[0]:''))}
console.log(res.length+' runs, clean '+res.filter(r=>!r.f.length).length);
for(const[k,v]of Object.entries(g).sort())console.log(k+'  ['+v.length+'] '+v.slice(0,7).join(' '));
process.exit(res.some(r=>r.f.length)?1:0);
