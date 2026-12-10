(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)); await sl(600);
const s=document.getElementById('uxSim'), btns=[...document.querySelectorAll('.ux-list button[aria-controls="uxPanel"]')], scn=document.getElementById('scn');
const vis=e=>getComputedStyle(e).display!=='none'&&e.getClientRects().length>0;
const exp={1:0,2:1,3:2}; const names=JSON.parse(document.getElementById('i18n').textContent).sc.map(x=>x.name);
const o={lang:document.documentElement.lang,w:innerWidth,areas:[],switch:[],errors:[]};
for(let i=0;i<8;i++){ btns[i].scrollIntoView({block:'center'}); btns[i].click(); await sl(80);
  const v=vis(s), want=i in exp; if(v!==want) o.errors.push('vis '+(i+1)); if(want&&+s.dataset.sc!==exp[i]) o.errors.push('map '+(i+1));
  const a={n:i+1,visible:v,expanded:btns[i].getAttribute('aria-expanded')};
  if(v){ s.focus(); s.click(); await sl(1400); const sel=[...scn.querySelectorAll('button')].findIndex(b=>b.getAttribute('aria-pressed')==='true');
    const top=document.getElementById('sim').getBoundingClientRect().top; const ae=document.activeElement;
    a.scenario=sel; a.name=(scn.querySelectorAll('button')[sel]||{}).textContent; a.expectName=names[exp[i]]; a.simTop=Math.round(top); a.focus=ae&&ae.closest('#scn')?'scn:'+ae.textContent:(ae&&ae.id||ae.tagName); a.mode=window.studyFig&&studyFig.state.mode;
    if(sel!==exp[i]) o.errors.push('scenario '+(i+1)); if(!(ae&&ae.closest('#scn')&&ae.getAttribute('aria-pressed')==='true')) o.errors.push('focus '+(i+1)); if(Math.abs(top)>120) o.errors.push('scroll '+(i+1)+':'+Math.round(top)); }
  o.areas.push(a); }
const seq=[1,0,3,4,2,7,1,5,3,6,2,0,1,4,3];
for(let r=0;r<3;r++) for(const i of seq){ btns[i].click(); await sl(30); const v=vis(s); const ok=v===(i in exp)&&(!v||+s.dataset.sc===exp[i]); o.switch.push(ok?1:0); if(!ok) o.errors.push('switch '+(i+1)+' r'+r); }
o.switch=o.switch.reduce((a,b)=>a+b,0)+'/'+o.switch.length;
const it=document.querySelector('.sim-intro'); o.intro=it&&vis(it)?it.textContent:null; o.introBelowGap=it?Math.round(document.getElementById('sim').getBoundingClientRect().top-it.getBoundingClientRect().bottom):null;
const m=document.getElementById('motionToggle'); o.motionVisible=vis(m);
o.overflow=document.documentElement.scrollWidth-document.documentElement.clientWidth; return o})()
