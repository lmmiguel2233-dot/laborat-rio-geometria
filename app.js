(() => {
'use strict';
const lessons = window.LESSONS;
const $ = (id) => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const colors = {main:'#172b40',guide:'#1477ac',helper:'#7a8893',final:'#a4441c',dim:'#647787',angle:'#a4441c'};
const shapes=['△','▭','◿','◇','▱','60°','90°','30°','45°','75°','120°'];
let index=0, lesson=lessons[0], compiled=[], total=0, time=0, playing=false, stopAt=null, lastFrame=0, currentStep=-1, speed=1, width=1,height=1;
let visited=new Set(); // local to this learning session; nothing is transmitted
const pi=Math.PI, rad=a=>a*pi/180;
const mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const polar=(o,r,a)=>[o[0]+r*Math.cos(rad(a)),o[1]+r*Math.sin(rad(a))];
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function opDuration(o) {
  if(o[0]==='seg'){
    if(o[3]==='dim'||o[3]==='helper')return 220;
    return Math.max(390,Math.min(950,340+length(o[1],o[2])*80));
  }
  if(o[0]==='arc')return o[5]==='guide' ? Math.max(640,Math.min(1250,500+Math.abs(o[4]-o[3])*5)) : 450;
  if(o[0]==='sq')return 260;
  return 145;
}
function compile(l){
  let offset=0, previous=new Set();
  return l.steps.map((step,i) => {
    let cursor=0;
    const entries=step.ops.map(op=>{
      const key=JSON.stringify(op), existing=previous.has(key);
      const start=cursor;
      if(!existing)cursor+=opDuration(op);
      return {op,existing,start,end:cursor};
    });
    previous=new Set(step.ops.map(o=>JSON.stringify(o)));
    const result={...step,entries,start:offset,drawEnd:offset+cursor,end:offset+cursor+Math.max(1300,Math.min(2500,step.description.length*13))};
    offset=result.end;return result;
  });
}
function getStep(t=time){for(let i=0;i<compiled.length;i++){if(t<compiled[i].end-0.00001)return i;} return compiled.length-1;}
function makeNav(){
  const groups=[['Figuras planas',0,5],['Ângulos',5,11]];
  $('lessonNav').innerHTML='';
  groups.forEach(([name,a,b])=>{
    const group=document.createElement('section');group.className='nav-group';
    const h=document.createElement('h3');h.textContent=name;group.appendChild(h);
    for(let i=a;i<b;i++){
      const btn=document.createElement('button'); btn.type='button';btn.dataset.lesson=i;
      btn.innerHTML='<span aria-hidden="true" class="nav-mini '+(i>=5?'angle':'')+'">'+shapes[i]+'</span><span class="nav-label"></span><span class="visited" aria-hidden="true"></span>';
      btn.querySelector('.nav-label').textContent=lessons[i].title;
      btn.addEventListener('click',()=>chooseLesson(i,true));group.appendChild(btn);
    }
    $('lessonNav').appendChild(group);
  });
  const select=$('mobileSelect');
  groups.forEach(([name,a,b])=>{
    const group=document.createElement('optgroup');group.label=name;
    for(let i=a;i<b;i++){const o=document.createElement('option');o.value=i;o.textContent=lessons[i].title;group.appendChild(o);}
    select.appendChild(group);
  });
  select.addEventListener('change',()=>chooseLesson(Number(select.value),true));
}
function updateNav(){
  document.querySelectorAll('[data-lesson]').forEach(b=>{
    const i=Number(b.dataset.lesson); b.setAttribute('aria-current',i===index?'true':'false');
    b.querySelector('.visited').textContent=visited.has(i)?'✓':'';
  });
  $('mobileSelect').value=index;
}
function chooseLesson(i,autoplay=false){
  if(i<0||i>=lessons.length)return;
  index=i;lesson=lessons[i];compiled=compile(lesson);total=compiled[compiled.length-1].end;
  currentStep=-1;time=0;stopAt=null;playing=autoplay;lastFrame=performance.now();
  $('lessonSection').textContent=lesson.section;
  $('lessonTitle').textContent=lesson.title;
  $('lessonDescription').textContent=lesson.description;
  $('lessonCheck').textContent=lesson.check;
  $('stepList').innerHTML='';$('stepTicks').innerHTML='';
  compiled.forEach((step,j)=>{
    const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.dataset.step=j;
    const n=document.createElement('span');n.className='step-num';n.textContent=j+1;
    const s=document.createElement('span');s.textContent=step.title;b.append(n,s);li.appendChild(b);$('stepList').appendChild(li);
    b.addEventListener('click',()=>jumpToStep(j,true));
    const tick=document.createElement('button');tick.type='button';tick.dataset.tick=j;tick.style.flex=String(step.end-step.start);tick.setAttribute('aria-label','Passo '+(j+1)+': '+step.title);tick.addEventListener('click',()=>jumpToStep(j,true));$('stepTicks').appendChild(tick);
  });
  $('nextLessonBtn').disabled=i===lessons.length-1;
  $('nextLessonBtn').textContent=i===lessons.length-1?'Última construção':'Próxima construção';
  updateNav();updateUI();render();
}
function togglePlay(){
  if(playing){playing=false;stopAt=null;}
  else{if(time>=total-1)time=0;playing=true;stopAt=null;lastFrame=performance.now();}
  updateUI();
}
function jumpToStep(j,animate=false){
  if(j<0||j>=compiled.length)return;
  const s=compiled[j];
  if(animate){time=s.start;playing=true;stopAt=s.end-1;lastFrame=performance.now();}
  else{time=j===compiled.length-1?total:s.end-1;playing=false;stopAt=null;if(j===compiled.length-1){visited.add(index);updateNav();}}
  updateUI();render();
}
function updateUI(){
  const j=getStep(),step=compiled[j];if(!step)return;
  if(currentStep!==j){
    currentStep=j;
    $('stepPill').textContent='PASSO '+(j+1)+' / '+compiled.length;
    $('stepTitle').textContent=step.title;$('stepDescription').textContent=step.description;
  }
  $('timeLabel').textContent='Passo '+(j+1)+' de '+compiled.length;
  $('timeline').value=Math.round(time/total*1000);$('timeline').setAttribute('aria-valuetext',Math.round(time/total*100)+' por cento, passo '+(j+1));
  $('percentage').textContent=Math.round(time/total*100)+'%';
  $('playGlyph').textContent=playing?'Ⅱ':'▶';
  $('playText').textContent=playing?'Pausar':time>=total-1?'Reproduzir':'Reproduzir';
  $('playBtn').setAttribute('aria-label',playing?'Pausar animação':'Reproduzir animação');
  $('previousBtn').disabled=j===0;$('nextBtn').disabled=j===compiled.length-1;
  document.querySelectorAll('[data-step]').forEach(b=>{
    let k=Number(b.dataset.step),done=k<j||time>=total-1;
    b.classList.toggle('active',k===j);b.classList.toggle('complete',done&&k!==j);
    b.querySelector('.step-num').textContent=done&&k!==j?'✓':String(k+1);
    if(k===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-tick]').forEach(b=>{
    let k=Number(b.dataset.tick);b.classList.toggle('active',k===j);b.classList.toggle('done',k<j||time>=total-1);
  });
}
function sizeCanvas(){
  width=canvas.clientWidth;height=canvas.clientHeight;
  let dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);render();
}
function viewport(bounds){
  const [xmin,ymin,xmax,ymax]=bounds;
  const padX=width<450?34:Math.min(76,width*.105),padY=height<360?45:56;
  const scale=Math.min((width-2*padX)/(xmax-xmin),(height-2*padY)/(ymax-ymin));
  const ox=(width-(xmax-xmin)*scale)/2-xmin*scale;
  const oy=(height+(ymax-ymin)*scale)/2+ymin*scale+7; // mathematical y-up
  return {scale,tr:p=>[ox+p[0]*scale,oy-p[1]*scale],font:width<450?14:16,labScale:width<450?1.02:1.3};
}
function setStyle(kind){
  ctx.strokeStyle=colors[kind]||colors.main;
  ctx.lineWidth={main:3.2,guide:2.2,helper:1.5,final:4.1,dim:1.2,angle:2.6}[kind]||2;
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.setLineDash(kind==='guide'?[9,6]:kind==='helper'?[5,5]:[]);
}
function lineScreen(a,b,kind){setStyle(kind);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
function label(p,s,dx,dy,color,v,center=false,alpha=1){
  if(!s)return;
  let [x,y]=v.tr(p);ctx.save();ctx.globalAlpha=alpha;
  ctx.textAlign=center?'center':'left';ctx.textBaseline='alphabetic';ctx.font='700 '+v.font+'px system-ui,sans-serif';
  ctx.lineWidth=4;ctx.strokeStyle='#fcfeff';ctx.setLineDash([]);
  ctx.strokeText(s,x+dx*v.labScale,y-dy*v.labScale);
  ctx.fillStyle=color;ctx.fillText(s,x+dx*v.labScale,y-dy*v.labScale);ctx.restore();
}
function drawOp(op,f,v){
  if(f<=0)return null;
  const [type,...a]=op;
  if(type==='seg'){
    const [p,q,k]=a, b=v.tr(p),end=v.tr(mix(p,q,f));
    lineScreen(b,end,k);
    if(f<1&&(k==='main'||k==='final'))return {type:'ruler',from:b,to:v.tr(q),tip:end,scale:v.scale};
  }else if(type==='arc'){
    const [o,r,start,end,k]=a,center=v.tr(o),now=start+(end-start)*f;
    setStyle(k);ctx.beginPath();ctx.arc(center[0],center[1],r*v.scale,-rad(start),-rad(now),end>start);ctx.stroke();
    if(f<1&&k==='guide')return {type:'compass',center,tip:v.tr(polar(o,r,now))};
  }else if(type==='dot'){
    const [p,s,dx,dy]=a;ctx.save();ctx.globalAlpha=f;
    ctx.fillStyle=colors.main;ctx.setLineDash([]);ctx.beginPath();ctx.arc(...v.tr(p),3.8,0,2*pi);ctx.fill();ctx.restore();label(p,s,dx,dy,colors.main,v,false,f);
  }else if(type==='label'){
    const [p,s,dx,dy,col]=a;label(p,s,dx,dy,col,v,true,f);
  }else if(type==='sq'){
    const [o,aa,bb,sz]=a;
    const p=polar(o,sz,aa),q=polar(o,sz,bb),r=add(p,[q[0]-o[0],q[1]-o[1]]);
    ctx.save();ctx.globalAlpha=f;lineScreen(v.tr(p),v.tr(r),'main');lineScreen(v.tr(r),v.tr(q),'main');ctx.restore();
  }
  return null;
}
function roundedRect(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);}
function pencil(point,rotation){
  ctx.save();ctx.translate(...point);ctx.rotate(rotation);
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-5,-13);ctx.lineTo(5,-13);ctx.closePath();ctx.fillStyle='#e2c09a';ctx.fill();
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-2,-5);ctx.lineTo(2,-5);ctx.closePath();ctx.fillStyle='#253442';ctx.fill();
  roundedRect(-5,-46,10,33,2);ctx.fillStyle='#d7a83f';ctx.fill();ctx.strokeStyle='#ae7d26';ctx.lineWidth=.8;ctx.stroke();
  ctx.fillStyle='#f0ca69';ctx.fillRect(-2.5,-46,3,33);ctx.fillStyle='#647482';ctx.fillRect(-5,-49,10,5);
  ctx.restore();
}
function drawRuler(tool){
  const {from,to,tip,scale}=tool;
  const dx=to[0]-from[0],dy=to[1]-from[1],d=Math.hypot(dx,dy);
  if(d<3)return;
  const a=Math.atan2(dy,dx);
  ctx.save();ctx.translate(...from);ctx.rotate(a);ctx.setLineDash([]);
  const rh=26,ry=7,x=-8,rw=d+16;
  roundedRect(x,ry,rw,rh,4);ctx.fillStyle='#e5f1f7e8';ctx.fill();ctx.strokeStyle='#749bb4';ctx.lineWidth=1.2;ctx.stroke();
  const tickStep=Math.max(5,scale*.2);let j=0;
  for(let tx=0;tx<=d+.1;tx+=tickStep,j++){
    const major=j%5===0;ctx.strokeStyle='#6a8799';ctx.lineWidth=major?1.15:.7;ctx.beginPath();ctx.moveTo(tx,ry+1);ctx.lineTo(tx,ry+(major?13:j%2===0?9:6));ctx.stroke();
  }
  ctx.restore();pencil(tip,a+.25);
}
function drawCompass(tool){
  const {center,tip}=tool,dx=tip[0]-center[0],dy=tip[1]-center[1],d=Math.hypot(dx,dy);
  if(d<5)return;
  // Fixed needle at center. The pencil and the hinge revolve around it.
  const h=Math.max(28,Math.min(104,d*.55));
  const hinge=[(center[0]+tip[0])/2+dy/d*h,(center[1]+tip[1])/2-dx/d*h];
  const lerp=(t)=>mix(hinge,tip,t);
  ctx.save();ctx.setLineDash([]);ctx.lineCap='round';
  function arm(end,metal){ctx.strokeStyle='#4d6579';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(...hinge);ctx.lineTo(...end);ctx.stroke();ctx.strokeStyle=metal;ctx.lineWidth=5;ctx.stroke();}
  arm(mix(hinge,center,.93),'#c7dbe7');arm(lerp(.76),'#c7dbe7');
  ctx.strokeStyle='#53616b';ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(...mix(hinge,center,.92));ctx.lineTo(...center);ctx.stroke();
  ctx.strokeStyle='#b17431';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(...lerp(.73));ctx.lineTo(...lerp(.94));ctx.stroke();
  ctx.strokeStyle='#283b49';ctx.lineWidth=2.1;ctx.beginPath();ctx.moveTo(...lerp(.93));ctx.lineTo(...tip);ctx.stroke();
  ctx.fillStyle='#617c91';ctx.beginPath();ctx.arc(...hinge,8,0,2*pi);ctx.fill();ctx.fillStyle='#dbeaf1';ctx.beginPath();ctx.arc(...hinge,3,0,2*pi);ctx.fill();
  ctx.fillStyle='#176c9b';ctx.beginPath();ctx.arc(...center,4,0,2*pi);ctx.fill();ctx.restore();
}
function render(){
  if(!compiled.length||!ctx)return;
  ctx.clearRect(0,0,width,height);
  const stage=compiled[getStep()],v=viewport(stage.bounds),local=time-stage.start;let tool=null;
  for(const item of stage.entries){
    const f=item.existing?1:Math.max(0,Math.min(1,(local-item.start)/(item.end-item.start||1)));
    const candidate=drawOp(item.op,f,v);if(candidate)tool=candidate;
  }
  const show=$('showTools').checked&&tool;
  if(show){
    if(tool.type==='ruler')drawRuler(tool);else drawCompass(tool);
    $('toolName').textContent=tool.type==='ruler'?'Régua':'Compasso';
  }
  $('toolTag').hidden=!show;
}
function tick(now){
  if(playing){
    const dt=Math.min(now-lastFrame,80);time+=Math.max(0,dt)*speed;
    if(stopAt!==null&&time>=stopAt){time=stopAt;playing=false;stopAt=null;if(time>=total-1){time=total;visited.add(index);updateNav();}}
    if(time>=total){time=total;playing=false;stopAt=null;visited.add(index);updateNav();}
    updateUI();render();
  }
  lastFrame=now;requestAnimationFrame(tick);
}
makeNav();chooseLesson(0,!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
if(!playing){time=compiled[0].drawEnd;updateUI();}
new ResizeObserver(sizeCanvas).observe($('canvasWrap'));sizeCanvas();
$('playBtn').addEventListener('click',togglePlay);
$('restartBtn').addEventListener('click',()=>{time=0;playing=true;stopAt=null;lastFrame=performance.now();updateUI();render();});
$('repeatBtn').addEventListener('click',()=>jumpToStep(getStep(),true));
$('previousBtn').addEventListener('click',()=>jumpToStep(getStep()-1,false));
$('nextBtn').addEventListener('click',()=>jumpToStep(getStep()+1,false));
$('nextLessonBtn').addEventListener('click',()=>{chooseLesson(index+1,true);document.querySelector('.heading').scrollIntoView({block:'start',behavior:'instant'});});
$('speedSelect').addEventListener('change',()=>{speed=Number($('speedSelect').value);});
$('showTools').addEventListener('change',render);
$('timeline').addEventListener('input',()=>{time=Number($('timeline').value)/1000*total;playing=false;stopAt=null;updateUI();render();});
const fullBtn=$('fullBtn');
if(!$('canvasWrap').requestFullscreen){fullBtn.hidden=true;}
fullBtn.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('canvasWrap').requestFullscreen();}catch(e){/* Fullscreen may be unavailable on some mobile browsers. */}});
document.addEventListener('fullscreenchange',()=>{fullBtn.textContent=document.fullscreenElement?'×':'⛶';fullBtn.setAttribute('aria-label',document.fullscreenElement?'Sair da tela cheia':'Ampliar prancheta');});
document.addEventListener('keydown',e=>{
  if(/^(INPUT|SELECT|BUTTON|TEXTAREA|A)$/.test(document.activeElement.tagName))return;
  if(e.code==='Space'){e.preventDefault();togglePlay();}
  else if(e.key==='ArrowLeft'){e.preventDefault();jumpToStep(getStep()-1,false);}
  else if(e.key==='ArrowRight'){e.preventDefault();jumpToStep(getStep()+1,false);}
});
requestAnimationFrame(tick);
// Helpful to browser inspection without exposing personal data.
})();
