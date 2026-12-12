// Runs inside the page (page.evaluate) and returns a list of layout faults. Shared by layout.mjs and taps.mjs.
// Sizes are measured as seen, after CSS zoom and transforms.
export const check=()=>{
  const vw=document.documentElement.clientWidth,f=[],add=(k,m)=>f.push(k+': '+m);
  const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&e.className.baseVal===undefined?'.'+String(e.className).trim().split(/\s+/).join('.'):''))+' "'+(e.textContent||e.alt||e.value||'').trim().replace(/\s+/g,' ').slice(0,26)+'"';
  const vis=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>0;
  const scale=e=>{let z=1;for(let a=e;a;a=a.parentElement){const s=getComputedStyle(a);z*=parseFloat(s.zoom)||1;if(s.transform!=='none'){const m=new DOMMatrix(s.transform);z*=Math.hypot(m.a,m.b)||1}}return z};
  const deco=e=>e.closest('svg,script,style,[aria-hidden="true"],.skip');
  const clipx=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement)if(/auto|scroll/.test(getComputedStyle(a).overflowX))return true;return false};
  const so=document.documentElement.scrollWidth-vw;if(so>0)add('overflow',so+'px');
  if(document.body.scrollWidth-vw>1){const w=[...document.body.querySelectorAll('*')].filter(e=>!e.closest('svg')&&vis(e)&&!deco(e)&&!clipx(e)&&e.getBoundingClientRect().right>vw+1);if(w[0])add('wider-than-screen',name(w[0])+' by '+Math.round(w[0].getBoundingClientRect().right-vw))}
  const boxes=[],tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),small=new Map();
  for(let n;n=tw.nextNode();){const el=n.parentElement;if(!n.textContent.trim()||deco(el)||!vis(el)||getComputedStyle(el).textOverflow==='ellipsis'||el.closest('.stack,.blur,.typed,pre,textarea,.scr:not(.on)'))continue;
    const r=document.createRange();r.selectNodeContents(n);const px=parseFloat(getComputedStyle(el).fontSize)*scale(el);
    // contrast against the nearest solid background; text over gradients, pictures or fades is left to the eye
    {let bg=el,op=1,solid=null;for(let a=el;a;a=a.parentElement){const s=getComputedStyle(a);op*=parseFloat(s.opacity);if(!solid){if(s.backgroundImage!=='none')break;const m=s.backgroundColor.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);if(m&&(m[4]===undefined||+m[4]>.94))solid=m.slice(1,4).map(Number);else if(!m||+m[4]>0)break}}
      const c=getComputedStyle(el).color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
      if(solid&&c&&op>.98&&!el.closest('[disabled],.off,.dont,.sbar,.outro')){const L=v=>{const[r,g,b]=v.map(x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};const a=L(c.slice(1).map(Number)),b=L(solid),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<3)add('low-contrast',name(el)+' '+k.toFixed(1)+':1')}}
    if(px<(el.closest('.device')?10:11))small.set(name(el),px.toFixed(1));
    let fixed=false;for(let a=el;a;a=a.parentElement)if(/fixed|sticky/.test(getComputedStyle(a).position))fixed=true;
    for(const b of r.getClientRects()){let{left,right,top,bottom}=b;const sx=clipx(el);
      if(!sx&&(right>vw+1||left<-1))add('text-off-screen',name(el));
      for(let a=el;a&&a!==document.body;a=a.parentElement){const s=getComputedStyle(a);if(s.display!=='inline'&&(s.overflowX!=='visible'||s.overflowY!=='visible')){const c=a.getBoundingClientRect();
        if(/hidden|clip/.test(s.overflowX)&&!sx&&right>c.right+2&&left<c.right)add('text-clipped',name(el)+' by '+Math.round(right-c.right));
        if(/hidden|clip/.test(s.overflowY)&&bottom-(bottom-top)*.2>c.bottom&&top<c.bottom&&!sx)add('text-clipped-y',name(el));
        left=Math.max(left,c.left);right=Math.min(right,c.right);top=Math.max(top,c.top);bottom=Math.min(bottom,c.bottom)}}
      const p=(bottom-top)*.22;if(!fixed&&right-left>2&&bottom-top>4)boxes.push({n,t:n.textContent.trim().slice(0,26),left,right,top:top+p,bottom:bottom-p})}
    if(getComputedStyle(el).position!=='absolute'&&!clipx(el)){let box=el;while(box&&box!==document.body){const s=getComputedStyle(box);if(s.display!=='inline'&&(s.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(s.borderLeftWidth)>0))break;box=box.parentElement}
      if(box&&box!==document.body){const t=r.getBoundingClientRect(),b=box.getBoundingClientRect();if(t.right>b.right+1||t.left<b.left-1)add('out-of-box',name(el)+' by '+Math.round(Math.max(t.right-b.right,b.left-t.left)))}}}
  for(const[k,v]of small)add('tiny-text',k+' '+v+'px');
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];if(a.n===b.n)continue;if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>3&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3)add('text-overlap','"'+a.t+'" x "'+b.t+'"')}
  const touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches||window.__touch;
  if(touch)for(const e of document.querySelectorAll('a[href],button,input,select,textarea,summary')){if(!vis(e)||deco(e))continue;const b=e.getBoundingClientRect();if((b.width<24||b.height<24)&&!e.closest('p'))add('small-tap',name(e)+' '+Math.round(b.width)+'x'+Math.round(b.height));
    if(e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]),select,textarea')&&parseFloat(getComputedStyle(e).fontSize)<16)add('ios-zoom-on-focus',name(e)+' '+getComputedStyle(e).fontSize)}
  for(const i of document.images)if(i.complete&&!i.naturalWidth)add('broken-img',i.src);
  for(const e of document.querySelectorAll('[data-reveal]:not(.in)'))if(e.getBoundingClientRect().height)add('never-revealed',name(e));
  for(const e of document.querySelectorAll('[data-fit-wrap]')){const z=parseFloat(e.style.zoom);if(z&&z<.8)add('section-shrunk',Math.round(z*100)+'% '+(e.closest('section,header')?.id||e.closest('section,header')?.className))}
  return[...new Set(f)]};
