// Taps through every toy on the site, then checks the layout again: the states a resting screenshot never shows.
//   node qa/kit/taps.mjs [http://localhost:4173]
import * as pw from 'playwright-core';
const base=process.argv[2]||'http://localhost:4173';
import { check } from './_check.mjs';
const sizes=[[280,653],[320,568],[390,664],[844,390],[820,1180],[1180,820],[1366,768]];
const flows={
 '/':[['readit','.js-shot button',2800],['io-tab2','.io .tabs button:nth-child(2)',500],['io-tab3','.io .tabs button:nth-child(3)',500],['week','#upcoming, .list-hd .tabs button:first-child',400],['all','.list-hd .tabs button:last-child',400],['send-phone','#vcsend',1800],['faq','details:nth-of-type(3) summary',300],['pad','.pad:nth-child(5)',300],['shuffle','#wshuf',300]],
 '/features':[['occ','.occ button:nth-child(2)',300],['readit','.js-shot button',2800],['dest','.dests button:nth-child(4)',300],['airplane','.switch',500],['stack','.stack',500]],
 '/compare':[['race','.race-top .btn',15000],['opp','.opp button:nth-child(3)',500]],
 '/about':[['conf1','.confs button:nth-child(1)',100],['conf2','.confs button:nth-child(2)',100],['conf3','.confs button:nth-child(4)',100],['conf4','.confs button:nth-child(6)',400],['game','.blur button, .blur .btn',700]],
};
let bad=0;
for(const en of ['chromium','webkit']){const b=await pw[en].launch();
 await Promise.all(sizes.map(async([w,h])=>{const touch=w<1300;const c=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
 await c.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; window.AudioContext = window.webkitAudioContext = undefined; }); // silent: the toys make real sounds
 if(touch)await c.addInitScript(()=>{window.__touch=1});
 for(const[p,steps]of Object.entries(flows)){const pg=await c.newPage();pg.setDefaultTimeout(8000);pg.setDefaultNavigationTimeout(60000);const errs=[];pg.on('pageerror',e=>errs.push('error: '+e));await pg.goto(base+p);await pg.waitForTimeout(600);
  const H=await pg.evaluate(()=>document.body.scrollHeight);for(let y=0;y<H;y+=h*.5){await pg.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await pg.waitForTimeout(60)}
  for(const[n,sel,t]of steps){try{await pg.locator(sel.split(', ').pop()).first()[touch?'tap':'click']();await pg.waitForTimeout(t);await pg.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<1e5&&a.playState==='running').map(a=>a.finished.catch(()=>0))));const f=(await pg.evaluate(check)).concat(errs.splice(0));if(f.length){bad+=f.length;console.log(en,w+'x'+h,p,n,f.slice(0,5).join(' ; '))}}catch(e){bad++;console.log(en,w+'x'+h,p,n,'STEP FAILED',String(e).split('\n')[0].slice(0,120))}}
  await pg.close()}await c.close()}));await b.close()}
console.log('interaction findings',bad);
process.exit(bad?1:0);
