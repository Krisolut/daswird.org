(async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms)); const q=s=>document.querySelector(s);
const vis=e=>getComputedStyle(e).display!=='none'&&e.getClientRects().length>0; const R=e=>e.getBoundingClientRect();
await sl(500); const SC={{SC}}, OK={{OK}}; const o={sc:SC,ok:OK,lang:document.documentElement.lang,w:innerWidth,h:innerHeight,err:[]};
const chips=[...document.querySelectorAll('#scn .chip')]; const cw=chips.map(c=>Math.round(R(c).width)); o.chipWidthsEqual=new Set(cw).size===1; o.chipMinH=Math.min(...chips.map(c=>R(c).height));
q('#sim').scrollIntoView({block:'start'}); await sl(200); const y0=scrollY;
chips[SC].click(); const t0=performance.now(); const ys=new Set(); const figT=new Set(); let awaitSeen=false, maxT=0;
while(performance.now()-t0<20000){ ys.add(Math.round(scrollY)); figT.add(Math.round(R(q('#fig')).top)); const m=studyFig.state.mode; if(m==='await'){awaitSeen=true;break} if(m==='done')break; await sl(100); }
o.forcedScroll=[...ys].some(y=>Math.abs(y-y0)>1); o.figMoved=[...figT].length>1?[...figT]:false;
const logVisible=[...q('#log').children].filter(vis).length; o.logVisibleCollapsed=logVisible; if(logVisible!==1) o.err.push('log collapsed shows '+logVisible);
if(q('#log').children.length && !q('#log .last')) o.err.push('no current event');
o.awaitSeen=awaitSeen;
if(awaitSeen){ await sl(250); const fc=R(q('#figcol')), d=R(q('#decision')), r=R(q('#run'));
  o.decisionGap=Math.round(d.top-fc.bottom); o.decisionBeforeRun=d.bottom<=r.top; o.decisionInView=d.bottom<=innerHeight; o.runPrimary=getComputedStyle(q('#run')).backgroundColor!=='rgba(0, 0, 0, 0)';
  if(o.decisionGap<0||o.decisionGap>40) o.err.push('decision not under figure: gap '+o.decisionGap); if(!o.decisionBeforeRun) o.err.push('decision below run'); if(o.runPrimary) o.err.push('run still primary');
  const lg0=q('#legToggle'); o.legToggleAtAwait=vis(lg0); if(vis(lg0)){ lg0.click(); await sl(50); o.legendOpenAwait=lg0.getAttribute('aria-expanded')+':'+vis(q('#legend'))+':'+[...q('#legend').children].filter(l=>!l.hidden).length; if(!vis(q('#legend'))) o.err.push('legend not opened'); lg0.click(); await sl(50); if(vis(q('#legend'))) o.err.push('legend not closed'); o.afterGlyph=getComputedStyle(lg0,'::after').content; } const a=q('#approve'), j=q('#reject'); o.btnH=[R(a).height,R(j).height]; o.names=[a.textContent, j.textContent, q('#declbl').textContent];
  const b=OK?a:j; b.focus(); b.click(); await sl(250); o.focusAfter=document.activeElement.id; if(o.focusAfter!=='run') o.err.push('focus after decide '+o.focusAfter);
  const t1=performance.now(); while(performance.now()-t1<15000&&studyFig.state.mode!=='done') await sl(100);
}
o.final=studyFig.state.mode; if(o.final!=='done') o.err.push('final '+o.final);
o.lastEvent=(q('#log .last')||{}).textContent;
const d2=R(q('#decision')), r2=R(q('#run')); o.decisionBackBelow=d2.top>r2.bottom; o.runPrimaryAfter=getComputedStyle(q('#run')).backgroundColor!=='rgba(0, 0, 0, 0)'; if(!o.runPrimaryAfter) o.err.push('run not primary after');
const lt=q('#logToggle'); o.logToggleVisible=vis(lt); if(vis(lt)){ lt.click(); await sl(50); o.logExpanded=lt.getAttribute('aria-expanded')+':'+[...q('#log').children].filter(vis).length; lt.click(); await sl(50); o.logCollapsedAgain=[...q('#log').children].filter(vis).length; }
const lg=q('#legToggle'); o.legToggleVisible=vis(lg); if(vis(lg)){ lg.click(); await sl(50); o.legendOpen=lg.getAttribute('aria-expanded')+':'+vis(q('#legend')); lg.click(); await sl(50); o.legendClosed=vis(q('#legend')); }
o.overflow=document.documentElement.scrollWidth-document.documentElement.clientWidth; return o})()
