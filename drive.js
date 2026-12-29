(() => {
'use strict';
const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const keys=[...document.querySelectorAll('.keys button')],stage=$('court'),touch=$('touch'),hint=$('hint'),art=$('art');
const names={rolls:'Rolls-Royce Ghost',maybach:'Mercedes-Maybach',w221:'Mercedes-Benz W221',w222:'Mercedes-Benz W222',w223:'Mercedes-Benz W223',vclass:'Mercedes-Benz V-Класс'};
const presets={1:{rolls:1},3:{rolls:1,maybach:2},9:{rolls:4,w222:2,w223:1,maybach:1,vclass:1}};
const asList=cars=>{
 const a=Object.keys(names).flatMap(k=>Array(cars[k]||0).fill(k));
 if(a.length>=4&&a.indexOf('maybach')>1)a.splice(1,0,...a.splice(a.indexOf('maybach'),1));
 return a
};
const exact=(cars,p)=>Object.keys(names).every(k=>(cars[k]||0)===(p[k]||0));
const tall=()=>stage.clientWidth<=stage.clientHeight;
let mode='yard',picked,spinning,door=false,inside=false,engine,preset=3,touched=false,openPaper=false,source=[],finger=false,flight,busy=0;
let fallback=false,spotData=[],buttons=[],lastFocus,details=null;
const bound=(n,l=0,r=1)=>Math.min(r,Math.max(l,n));
const clamp=t=>{t=bound(t);return t*t*(3-2*t)};
const identity=() => tall()?'m':'d';
function changeMode(newMode){
 stage.dataset.mode=mode=newMode;
 if(mode!=='inspection')stage.removeAttribute('data-cabin');
 $('inspection').hidden=mode!=='inspection';$('instrument').inert=mode!=='yard';
 if(mode!=='yard')hint.hidden=true
}
function paintKey(cars){
 preset=Number(Object.keys(presets).find(k=>exact(cars,presets[k])))||0;
 for(const b of keys)b.setAttribute('aria-pressed',+b.dataset.key===preset);
 const label=$('selection');label.hidden=!!preset;
 label.textContent=window.trip.lineup;
 if(!source.length)label.textContent='Нурислам поможет подобрать машины';
}
function poster(path){
 $('mobileSource').srcset='posters/'+path[1]+'.webp';
 $('first').src='posters/'+path[0]+'.webp';
 art.classList.remove('withdrawn');
}
const showScene=()=>art.classList.add('withdrawn');
function settle(){stage.dataset.rest='true'}
function action(){
 touched=true;engine?.interrupt();
 if(engine)showScene();
 stage.dataset.rest='false';
}
const chg=()=>{action();hint.hidden=true};
function position(list){
 if(mode!=='yard')return;
 spotData=list;const w=stage.clientWidth,h=stage.clientHeight;
 if(list.map(o=>o.type).join('|')!==buttons.map(o=>o.dataset.type).join('|')){
  buttons=list.map(({type,i})=>{
   const el=document.createElement('button');el.type='button';el.dataset.type=type;el.dataset.index=i;
   el.setAttribute('aria-label',names[type]+(list.filter(x=>x.type===type).length>1?' №'+(1+list.slice(0,i).filter(x=>x.type===type).length):''));
   el.onpointerenter=e=>{if(e.pointerType!=='touch'&&mode==='yard'){label(i);engine?.warm(type)}};
   el.onpointerleave=el.onblur=()=>{hint.hidden=true};
   el.onfocus=()=>{if(el.matches(':focus-visible'))label(i)};
   el.onclick=()=>inspect(i);return el
  });touch.replaceChildren(...buttons)
 }
 for(const s of list){
  const el=buttons[s.i],dx=(s.front[0]-s.rear[0])*w,dy=(s.front[1]-s.rear[1])*h,len=Math.hypot(dx,dy);
  el.hidden=!s.visible;
  Object.assign(el.style,{left:s.x*100+'%',top:s.y*100+'%',width:Math.max(31,len*1.11)+'px',height:Math.max(25,len*.465)+'px',transform:'translate(-50%,-50%) rotate('+Math.atan2(dy,dx)+'rad)'})
 }
}
function label(i){
 const s=spotData[i];if(!s)return;hint.textContent=names[s.type];hint.hidden=false;
 hint.style.left=bound(s.x*stage.clientWidth-hint.offsetWidth/2,10,stage.clientWidth-hint.offsetWidth-10)+'px';
 hint.style.top=Math.max(11,Math.min(s.front[1],s.rear[1])*stage.clientHeight-buttons[i].offsetHeight*.38-31)+'px'
}
function fallbackView(){
 if(mode!=='yard')return;
 const m=tall(),n=source.length;stage.toggleAttribute('data-single',!preset&&n===1);
 $('first').alt=window.trip.lineup;
 if(preset===3)poster(['d3','m3']);
 else if(preset)poster(['d'+preset,'m'+preset]);
 else if(!n)poster(['empty','empty-m']);
 else if(n===1)poster([source[0]+'-0',source[0]+'-0']);
 else poster(['empty','empty-m']);
 stage.classList.toggle('roster',!preset&&n>1);
 let list=source.map((type,i)=>{
  let p;
  if(preset===3)p=(m?[[.477,.595],[.318,.395],[.705,.354]]:[[.344,.612],[.422,.315],[.669,.453]])[i];
  else if(preset===9)p=(m?[[.347,.713],[.3,.578],[.513,.559],[.366,.457],[.59,.439],[.44,.34],[.652,.325],[.504,.233],[.684,.21]]:[[.229,.647],[.282,.426],[.402,.675],[.366,.22],[.603,.696],[.455,.464],[.504,.263],[.634,.472],[.746,.272]])[i];
  else p=[.5,.5];
  const z=preset===1||n===1?.255:preset===9?(m?.08:.072):.135;
  return {type,i,x:p[0],y:p[1],front:[p[0]-z,p[1]+z*.52],rear:[p[0]+z,p[1]-z*.52],visible:true}
 });
 position(list);
 for(const b of buttons)b.textContent=!preset&&n>1?names[b.dataset.type]:'';
 stage.dataset.rest='true'
}
function offline(){
 if(fallback)return;
 $('sunset').hidden=true;stage.classList.remove('dark');
 engine?.pause(true);engine=null;fallback=true;
 stage.classList.add('flat');stage.dataset.renderer='stills';
 if(mode==='inspection')stillDetail();else if(mode==='flight')finishFlight();else fallbackView()
}
function schedule(){
 source=asList(window.trip.cars);paintKey(window.trip.cars);
 if(engine){showScene();engine.dispatch(source).catch(offline)}else fallbackView()
}
function startKey(n){
 if(mode!=='yard')return;
 previewTask++;notice('');action();const same=preset===n;window.trip.pick(presets[n]);
 if(same){if(engine?.ready)settle(source);else if(!engine)fallbackView()}
}
keys.forEach(b=>b.onclick=()=>startKey(+b.dataset.key));
$('change').onclick=()=>{chg();window.trip.edit()};
$('dateKey').onclick=()=>{chg();window.trip.open()};
window.addEventListener('lineup',schedule);
window.addEventListener('paper',e=>{
 openPaper=e.detail;stage.classList.toggle('onpaper',openPaper);
 if(engine){showScene();stage.dataset.rest='false';engine.book(openPaper)}
});
function state(){
 $('interiorPoints').hidden=!inside;
 stage.toggleAttribute('data-cabin',inside);
 $('resetLook').hidden=!inside||!engine;
 $('resetLook').textContent='Вернуть ракурс';
 $('touch').setAttribute('aria-label',inside?'Осмотреться в салоне':'Автомобили во дворе');
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(point===b.dataset.view));
 $('rotate').hidden=inside;$('swing').hidden=inside;
 $('swing').textContent=door?'Закрыть дверь':'Открыть дверь';
 $('swing').setAttribute('aria-pressed',door);
 $('inside').textContent=inside?'Снаружи':'Посмотреть салон';
 $('inside').setAttribute('aria-pressed',inside)
}
function stillDetail(){
 const id=inside?(point==='row'?'salon':point):(door?'open':spinning);
 const image=picked+'-'+id;poster([image,image]);$('first').alt=names[picked];
}
function inspect(i){
 if(mode!=='yard'||!spotData[i])return;
 if(engine&&!engine.ready){
  const current=spotData[i];if(!current)return;
  const aim=++previewTask;notice('Осмотр после остановки',1900);
  const check=()=>{if(aim!==previewTask||mode!=='yard'||openPaper||!engine)return;if(!engine.ready){requestAnimationFrame(check);return}notice('');if(spotData[i]?.type===current.type)inspect(i)};check();return
 }
 chg();lastFocus=buttons[i];requestedCar='';setupInspection(spotData[i].type);
 if(engine)engine.show(i);else stillDetail();
 $('yardBack').focus({preventScroll:true})
}
function leave(restore=true){
 if(mode!=='inspection')return;
 previewTask++;notice('');changeMode('yard');finger=false;requestedCar='';
 const previous=temporary;temporary=false;
 if(previous&&restore&&engine){engine.leave();engine.dispatch(source).catch(offline);return}
 if(engine){stage.dataset.rest='false';engine.leave()}else fallbackView();
 if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})
}
$('yardBack').onclick=()=>leave();
$('swing').onclick=()=>{inside=false;door=engine?engine.door(!door):!door;state();if(!engine)stillDetail()};
$('inside').onclick=()=>{point='row';inside=engine?engine.cabin():!inside;if(inside)door=true;state();if(!engine)stillDetail()};
function rotate(a,css=false){
 if(inside){inside=false;point="row";state()}
 if(engine)engine.turn(a,css);
 else{spinning=(spinning+(a>0?1:3))%4;door=false;state();stillDetail()}
}
$('rotate').onclick=()=>rotate(68);
$('pictures').onclick=()=>{engine?.pause(true);window.stories.photos(picked)};
let requestedCar='',temporary=false,previewTask=0,point='row',noticeTimer;
const fleet=$('fleet');
function notice(text,ms=2400){
 clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').hidden=!text;
 if(ms)noticeTimer=setTimeout(()=>{$('notice').hidden=true},ms)
}
function illumination(){
 const active=$('sunset').getAttribute('aria-checked')==='true';
 stage.classList.toggle('dark',active);engine?.setNight(active)
}
$('sunset').onclick=()=>{
 $('sunset').setAttribute('aria-checked',String($('sunset').getAttribute('aria-checked')!=='true'));illumination()
};
function browse(){
 if(!fleet.open){fleet.showModal();engine?.pause(true)}
}
function fleetRows(){
 const rows=[];
 for(const [type,name] of Object.entries(names)){
  const b=document.createElement('button'),img=new Image(),text=document.createElement('span'),action=document.createElement('small');
  img.loading='lazy';img.alt='';img.src='posters/'+type+'-0.webp';b.dataset.car=type;
  action.textContent='Осмотреть';text.textContent=name;text.append(action);b.append(img,text);
  b.onpointerenter=e=>{if(e.pointerType!=='touch')engine?.warm(type)};
  b.onfocus=()=>engine?.warm(type);
  b.onclick=()=>catalogue(type);
  rows.push(b)
 }
 $('fleetList').replaceChildren(...rows)
}
fleetRows();
$('garage').onclick=$('switchCar').onclick=browse;
$('fleetBack').onclick=()=>fleet.close();
fleet.addEventListener('close',()=>engine?.pause(false));
fleet.addEventListener('click',e=>{
 const r=fleet.getBoundingClientRect();
 if(e.target===fleet&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))fleet.close()
});
function setupInspection(type){
 picked=type;spinning=0;inside=door=false;point='row';
 stage.classList.remove('roster');changeMode('inspection');$('carName').textContent=names[picked];
 $('addCar').disabled=trip.cars[picked]>=20;
 state();$('yardBack').focus({preventScroll:true})
}
async function catalogue(type){
 if(mode==='inspection')leave(false);
 const ticket=++previewTask;requestedCar=type;
 fleet.close();engine?.pause(false);chg();lastFocus=$('garage');setupInspection(type);
 if(!engine){stillDetail();return}
 try{
  let i=engine.state.types.indexOf(type);
  if(i<0||!engine.ready){
   temporary=true;notice('Готовим '+names[type],0);
   await engine.dispatch([type],true);i=0;
  }
  if(ticket!==previewTask)return;
  notice('');engine.show(i);if(door)engine.door(true);if(inside)engine.cabin(point)
 }catch{if(ticket===previewTask){notice('');offline()}}
}
function choose(action){
 const car=picked,cars=trip.cars;
 leave(false);
 const group=action==='only'?{[car]:1}:action==='add'?{...cars,[car]:cars[car]+1}:cars[car]?cars:{[car]:1};
 const unchanged=exact(group,cars);
 trip.pick(group);
 if(unchanged)schedule();
 if(action==='date')trip.open();
 else notice(names[car]+(action==='only'?' выбран':' добавлен'),1700)
}
$('onlyCar').onclick=()=>choose('only');
$('addCar').onclick=()=>choose('add');
$('chooseCar').onclick=()=>choose('date');
for(const b of document.querySelectorAll('[data-view]')){
 b.onclick=()=>{
  if(point===b.dataset.view){engine?.centre();return}
  point=b.dataset.view;
  if(engine)engine.cabin(point);else stillDetail();
  state();
 }
}

const pointers=new Map();
let gap=0;
const span=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
$('resetLook').onclick=()=>engine?.centre();
touch.ondblclick=()=>{if(mode==='inspection')engine?.centre()};
touch.onwheel=e=>{
 if(mode!=='inspection'||!engine)return;
 e.preventDefault();
 const r=touch.getBoundingClientRect();
 engine.magnify(Math.exp(-bound(e.deltaY,-100,100)*(e.ctrlKey?.009:.0027)),(e.clientX-r.left)/r.width*2-1,1-2*(e.clientY-r.top)/r.height)
};
touch.onpointerdown=e=>{
 if(mode!=='inspection')return;
 touch.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2)gap=span()
};
touch.onpointermove=e=>{
 if(mode!=='inspection'||!pointers.has(e.pointerId))return;
 const old=pointers.get(e.pointerId),dx=old.x-e.clientX,dy=e.clientY-old.y;
 if((inside||pointers.size===2)&&engine){
  old.x=e.clientX;old.y=e.clientY;
  if(pointers.size===2){const d=span();if(gap>0&&d>0){
   const [a,b]=[...pointers.values()],r=touch.getBoundingClientRect();
   engine.magnify(d/gap,(a.x+b.x-2*r.left)/r.width-1,1-(a.y+b.y-2*r.top)/r.height)
  }gap=d}
  else engine.pan(-dx*148/stage.clientWidth,dy*142/stage.clientHeight);
 }else if(!inside&&Math.abs(dx)>(engine?1:34)){
  rotate(dx*230/stage.clientWidth,true);old.x=e.clientX
 }
};
touch.onpointerup=touch.onpointercancel=touch.onlostpointercapture=e=>{pointers.delete(e.pointerId);gap=0};
function fly(bio){
 if(mode!=='yard')return;
 chg();const portal=$('portal');changeMode('flight');
 const node=document.createElement(bio?'img':'video');
 if(bio)node.src='media/59.webp';
 else{node.playsInline=true;node.muted=node.defaultMuted=true;node.preload='auto';node.src='media/video3.mp4';node.load()}
 flight={bio,node,playing:false};
 portal.className=bio?'bio':'';portal.replaceChildren(node);portal.style.opacity='0';portal.hidden=false;
 if(!engine||reduced.matches){finishFlight();return}
 engine.entrance(bio);flight.timer=setTimeout(finishFlight,4100)
}
function portalFrame(t,pts){
 if(!flight)return;
 const {bio,node}=flight,portal=$('portal');
 if(!bio&&t>.51&&!flight.playing){flight.playing=true;node.play().catch(()=>{})}
 if(bio){
  portal.style.opacity=String(clamp((t-.56)/.43));
 }else if(pts){
  const [peak,l,r,base]=pts;
  const k=clamp((t-.625)/.36),w=stage.clientWidth,h=stage.clientHeight;
  const x=(peak[0]*(1-k)+.5*k)*w,y=(peak[1]*(1-k)-.12*k)*h;
  const half=Math.abs(l[0]-r[0])*w*.5*(1-k)+w*.752*k;
  const mid=((l[1]+r[1])*.5*(1-k)+.37*k)*h,bottom=(base[1]*(1-k)+1.17*k)*h;
  const path='M '+x+' '+y+' Q '+(x-half)+' '+(y+(mid-y)*.272)+' '+(x-half)+' '+mid+' V '+bottom+' H '+(x+half)+' V '+mid+' Q '+(x+half)+' '+(y+(mid-y)*.272)+' '+x+' '+y+' Z';
  portal.style.clipPath=t>.98?'none':'path("'+path+'")';
  portal.style.opacity=String(clamp((t-.44)/.29));
  node.style.opacity=String(.32+.68*clamp((t-.5)/.43))
 }
 if(t>=1)finishFlight()
}
function finishFlight(){
 if(!flight)return;const {bio,node,timer}=flight;flight=null;clearTimeout(timer);
 if(bio)window.stories.about();else window.stories.trips(node.currentTime||0,node);
 engine?.pause(true);
 $('portal').hidden=true;$('portal').replaceChildren();$('portal').style.clipPath='';
}
$('trips').onclick=()=>fly(false);$('profile').onclick=()=>fly(true);
window.addEventListener('storiesclosed',e=>{
 engine?.pause(false);
 if(mode==='flight'){changeMode('yard');if(engine)engine.leave();else fallbackView()}
 else if(mode==='inspection'&&e.detail.order)leave()
});
window.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey)return;
 if(mode==='inspection'){
  if(e.key==='Escape')leave();
  if(inside&&engine&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(e.key)){
   e.preventDefault();
   if(e.key==='Home')engine.centre();
   else if(e.key==='+'||e.key==='-')engine.magnify(e.key==='+'?1.17:.85);
   else engine.pan(e.key==='ArrowLeft'?9:e.key==='ArrowRight'?-9:0,e.key==='ArrowUp'?7:e.key==='ArrowDown'?-7:0)
  }else if(!inside&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))rotate(e.key==='ArrowRight'?50:-50)
 }else if(mode==='yard'&&['1','3','9'].includes(e.key))startKey(+e.key);
 else if(mode==='flight'&&flight&&e.key==='Escape'){
  clearTimeout(flight.timer);flight.node.pause?.();flight=null;
  $('portal').hidden=true;$('portal').replaceChildren();changeMode('yard');engine?.leave()
 }
});
window.addEventListener('resize',()=>{
 clearTimeout(busy);
 busy=setTimeout(()=>{if(engine){showScene();engine.resize()}else if(mode==='yard')fallbackView()},112)
});
document.addEventListener('visibilitychange',()=>engine?.pause(document.hidden||$('stories').open||fleet.open));
$('drawing').addEventListener('webglcontextlost',e=>{e.preventDefault();offline()});
changeMode('yard');schedule();
(async()=>{
 if(location.protocol==='file:')return offline();
 try{
  const atLaunch=source;
  const {build}=await import('./world.js');
  const api=await build($('drawing'),atLaunch,{positions:position,rest:settle,portal:portalFrame,touched:()=>touched});
  if(fallback)return api.pause(true);
  engine=api;
  Object.defineProperty(window,'courtyard',{get:()=>engine});
  stage.classList.remove('roster');stage.dataset.renderer='webgl';
  if(atLaunch.join()!==source.join())await api.dispatch(source,true);
  if(openPaper)api.book(true);
  if(mode==='inspection'){
    let idx=source.indexOf(picked);
    if(idx<0){temporary=true;await api.dispatch([picked],true);idx=0}
    if(mode==='inspection'){api.show(idx);if(door)api.door(true);if(inside){api.cabin(point);state()}}
  }
  if($('stories').open||fleet.open)api.pause(true);
  if(!reduced.matches&&!touched)setTimeout(()=>document.querySelector('.keys').classList.add('glint'),1490);
  $('sunset').hidden=false;illumination();showScene();
 }catch(err){console.error('Courtyard',err);offline()}
})();
})();
