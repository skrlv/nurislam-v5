import {touring} from './v5/roadkit.js';
import {rearView} from './mirror.js';
import {boundStones} from './ranges.js';
import {initTrim} from './trim.js';
import {convoy} from './fleet.js';
import {sunset} from './enamel.js';
import {approach,cabinFrame,passenger,exterior} from './cabin.js';
import * as T from './vendor/three.js';
import {derbent,foundation} from './derbent.js';
import {loadCar,mount,names,releaseDetail} from './garage.js';
import {bays,overview,road,clamp,ease,mix} from './traffic.js';
const rad=Math.PI/180, vec=(...args)=>new T.Vector3(...args);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const placed=(unit,p)=>{unit.pose=p;unit.group.position.set(p[0],.004,p[1]);unit.group.rotation.y=p[2]};
const towards=(now,target,speed)=>now+clamp(target-now,-speed,speed);
const near=(v,w)=>Math.abs(v-w)<.001;
const close=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const degrees=a=>Math.atan2(Math.sin(a*rad),Math.cos(a*rad))/rad;
export async function build(canvas,initial,callbacks){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(17,1.6,.08,250);
 const gl=renderer.getContext();
 const economical=(navigator.deviceMemory||8)<5||/SwiftShader/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER));
 renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 initTrim(renderer);
 const fleet=convoy(scene),reflect=rearView(scene,renderer);
 const compiled=new WeakSet();
 function prepare(model){
  if(!renderer.compileAsync||compiled.has(model))return;
  compiled.add(model);
  const target=new T.WebGLRenderTarget(2,2);
  const prev=renderer.getRenderTarget();
  try{
   renderer.setRenderTarget(target);
   renderer.compileAsync(model,camera,scene).catch(()=>compiled.delete(model))
  }finally{renderer.setRenderTarget(prev);target.dispose()}
  renderer.compileAsync(model,camera,scene).catch(()=>compiled.delete(model))
 }
 const first=initial.length<2?1:initial.length<=3?2:3;
 const [yard]=await Promise.all([derbent(scene,renderer,{simple:economical}),...[...new Set(initial)].map(t=>loadCar(t,first))]);
 const {tree,grove,sun}=yard;
 const assets={},pool={};
 let headX=0,headY=0,zoom=1,offsetX=0,offsetY=0,promotion=0,upgrading=false,lastShadow=-100;
 const readyAssets=new Map(),recent=new Set();
 // Only mounted cars and the two most recently handled HD kits are kept hot.
 function evict(){
  const keep=new Set([...units,...exits].filter(u=>!u.level).map(u=>u.type));
  if(subject)keep.add(subject.type);
  for(const type of [...recent].reverse())if(keep.size<(economical||tall?1:2))keep.add(type);
  for(const type of recent){
   const key=cacheKey(type,0);
   if(keep.has(type)||!readyAssets.has(key))continue;
   for(const old of pool[key]||[]){
    old.shade.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
    for(const b of old.body.userData.brakes)b.dispose()
   }
   delete pool[key];recent.delete(type);
   releaseDetail(type,readyAssets.get(key));readyAssets.delete(key)
  }
 }
 const cacheKey=(type,level)=>type+'/'+level;
 const prime=async(type,level)=>{
  const id=cacheKey(type,level);
  if(!level){recent.delete(type);recent.add(type)}
  if(readyAssets.has(id))return readyAssets.get(id);
  const car=await loadCar(type,level);
  readyAssets.set(id,car);if(!level&&active)setTimeout(evict,800);return car
 };
 let scaled=false,lastGesture=-2000;
 let running=false,aspect,tall,quality,lastRender=0,lastTime=0,dirty=true,shadows=true;
 let units=[],exits=[],subject,rotate=0,looking=false,book=false,trip=0,profile=0,requested=initial,nowShowing=initial,elapsed=0;
 let live,travel,sequence,beginning=false,delay=0,prepared=true,serial=0,settled=false,active=true,dragging=false;
 let desired=initial,tilt=0,view='row',hour=0,afterDark=0,average=.017;
 function setNight(value){
  afterDark=Number(value);if(reduced.matches)hour=afterDark;invalidate(false)
 }
 function grade(p,n){
  if(!p||n===1)return 1;
  if(n>6)return 3;
  const [width,x,z,a,b,h,fov]=overview(n,aspect);
  const d=width/(2*aspect*Math.tan(fov*rad*.5));
  const depth=d-((p[0]-x)*Math.sin(a*rad)+(p[1]-z)*Math.cos(a*rad))*Math.cos(b*rad);
  const px=5.37*canvas.clientWidth*quality*d/(Math.max(1,depth)*width);
  return px>(economical?600:502)?1:px<(economical?300:n>4?254:211)?3:2;
 }
 function swap(u,level){
  if(u.level===level||!readyAssets.has(cacheKey(u.type,level)))return;
  const fresh=allocate(u.type,u.pose,level);
  const i=units.indexOf(u);if(i<0){release(fresh);return}
  fresh.open=u.open;fresh.front=u.front;fresh.angle=u.angle;fresh.driver=u.driver;fresh.light=u.light;
  fresh.body.userData.setDoor(ease(fresh.angle));fresh.body.userData.setDoor(ease(fresh.driver),true);
  fresh.shade.userData.pool.material.opacity=.195*ease(fresh.angle);
  for(let i=0;i<u.body.userData.wheels.length;i++)fresh.body.userData.wheels[i].spin.rotation.x=u.body.userData.wheels[i].spin.rotation.x;
  if(u===subject)subject=fresh;
  units[i]=fresh;release(u);invalidate()
 }
 function refreshLOD(){
  for(const u of [...units]){
   if(subject===u||u.run)continue;
   const level=grade(u.pose,units.length);
   if(level===u.level)continue;
   if(readyAssets.has(cacheKey(u.type,level)))swap(u,level);
   else if(!u.requesting){
    u.requesting=true;
    prime(u.type,level).then(()=>{
     u.requesting=false;if(subject!==u&&!u.run&&units.includes(u)&&grade(u.pose,units.length)===level)swap(u,level)
    }).catch(()=>{u.requesting=false})
   }
  }
 }
 function pan(dx,dy){
  if(!subject||!looking||travel)return;
  lastGesture=performance.now();headX=clamp(headX+dx,-126,126);headY=clamp(headY+dy,-74,78);
  invalidate(false)
 }
 function magnify(factor,x=0,y=0){
  if(!subject||trip||profile||book)return;
  const old=zoom;
  zoom=clamp(old*factor,1,looking?3.75:5);
  if(!looking){
   const k=zoom/old;
   offsetX=clamp(k*offsetX+(1-k)*x,1-zoom,zoom-1);
   offsetY=clamp(k*offsetY+(1-k)*y,1-zoom,zoom-1)
  }
  lastGesture=performance.now();invalidate(false)
 }
 function centre(){offsetX=offsetY=headX=headY=0;zoom=1;invalidate(false)}
 let pendingWarm;
 function warm(type){
  clearTimeout(pendingWarm);
  if(type&&!economical)pendingWarm=setTimeout(()=>{
   prime(type,0).then(model=>{
    if(!subject&&active&&settled)prepare(model)
   }).catch(()=>{})
  },155)
 }
 function invalidate(shade=true){dirty=true;shadows=shadows||shade;if(!running&&active){running=true;requestAnimationFrame(update)}}
 function size(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  aspect=w/h;tall=aspect<1;camera.aspect=aspect;
  quality=Math.min(Math.max(1,devicePixelRatio),tall?2:1.6,Math.sqrt((economical?1150000:2450000)/(w*h)));
  renderer.setPixelRatio(quality);renderer.setSize(w,h,false);
  const cameraHome=overview(units.length,aspect);
  if(!live)live=cameraHome;
  invalidate()
 }
 function allocate(type,point,level=2){
  if(!readyAssets.has(cacheKey(type,level)))level=assets[type].userData.lod;
  const key=cacheKey(type,level),far=level===3;
  const recycled=pool[key]?.pop();
  if(recycled){scene.add(recycled.group);placed(recycled,point);recycled.group.visible=true;recycled.run=null;recycled.body.rotation.x=recycled.body.rotation.z=0;recycled.angle=recycled.open=recycled.driver=recycled.front=recycled.light=0;for(const {steer} of recycled.body.userData.wheels)steer.visible=true;recycled.body.userData.setDoor(0);recycled.body.userData.setDoor(0,true);recycled.shade.userData.pool.material.opacity=0;return recycled}
  const body=mount(readyAssets.get(key)),group=new T.Group(),shade=foundation(body);
  group.add(body,shade);scene.add(group);
  boundStones(T,body,{vehicle:true,facades:28});
  const tiny=[];
  body.traverse(o=>{if(o.isMesh&&/Cabin (Satin|Legends|Buckle|Quilt|Piping|Ambient|Veneer)|Tread|Piston|Rotor|Brake disc|Belt stitch|Brake caliper/i.test(o.material.name))tiny.push(o)});
  const u={body,group,shade,type,key,far,level,tiny,driver:0,front:0,angle:0,open:0,light:0,move:0};
  placed(u,point);return u
 }
 function release(u){
  u.movingShell=false;u.motion?.(false,0);scene.remove(u.group);(pool[u.key]??=[]).push(u)
 }
 function send(u,end,start,duration,phase){
  const track=road(u.pose,end,phase==='arrive');
  u.run={track,start,duration,phase,dist:0};u.open=u.front=0;
  if(phase==='leave')u.light=.4;
 }
 function tickDrive(u,dt){
  const run=u.run;if(!run)return false;
  const {start,duration,phase,track}=run;
  const t=clamp((elapsed-start)/duration);
  if(!t)return true;
  const f=phase==='leave'?t*t:phase==='arrive'?1-(1-t)**1.69:ease(t);
  const next=track.sample(f);
  const dx=track.d*f-run.dist;run.dist+=dx;
  const bend=track.sample(clamp(f+.064))[2]-track.sample(clamp(f+.006))[2];
  for(const {steer,spin,front,radius} of u.body.userData.wheels){
   if(front)steer.rotation.y=towards(steer.rotation.y,t>.94?0:clamp(bend*3.3,-.53,.53),3*dt);
   spin.rotation.x=(spin.rotation.x+dx*(track.reverse?-1:1)/radius)%(Math.PI*2)
  }
  if(u.body.userData.handwheel)u.body.userData.handwheel.rotation.z=-u.body.userData.wheels[0].steer.rotation.y*2.4;
  u.body.rotation.x=phase==='leave'?-.013*Math.sin(Math.PI*t):.014*Math.sin(Math.PI*(t-.51)*2)*(1-t**6);
  u.body.rotation.z=clamp(-bend*.023,-.018,.018)*Math.sin(t*Math.PI);
  placed(u,next);
  if(phase!=='leave'&&t>.78)u.light=.55;
  if(phase!=='leave'&&t>.85)u.settle=.47;
  if(t===1){u.run=null;if(u.body.userData.handwheel)u.body.userData.handwheel.rotation.z=0;u.body.rotation.x=u.body.rotation.z=0;for(const w of u.body.userData.wheels)w.steer.rotation.y=0}
  return true
 }
 function hinge(u,dt,fast){
  let moved=false;
  if(u.settle>0&&!u.run){
   u.settle=fast?0:Math.max(0,u.settle-dt);
   u.body.rotation.x=.008*Math.sin((.47-u.settle)*16)*Math.pow(u.settle/.47,2);
   moved=true
  }
  if(u.run&&(u.pose[1]<-4||(u.run.phase==='arrive'&&elapsed<u.run.start))){u.group.visible=false;return moved}
  if(!u.group.visible&&(!subject||u.run))u.group.visible=true;
  if(u.angle!==u.open||u.driver!==u.front||fast){
   u.angle=fast?u.open:towards(u.angle,u.open,dt*1.31);
   u.driver=fast?u.front:towards(u.driver,u.front,dt*1.5);
   const d=ease(u.angle);
   u.body.userData.setDoor(d);u.body.userData.setDoor(ease(u.driver),true);
   u.shade.userData.pool.material.opacity=.195*d;
   moved=true
  }
  if(u.light>0||fast){
   u.light=fast?0:Math.max(0,u.light-dt);
   for(const m of u.body.userData.brakes)m.emissiveIntensity=.1+clamp(u.light*8)*2.83;
   moved=true
  }
  return moved
 }
 function target(){
  let p=overview(units.length,aspect);
  if(trip)p=[tall?3.18:6.96,0,-.2,1,3,2.04,tall?34:30,0];
  else if(profile||subject){
   const u=profile?(units.find(v=>v.type==='rolls')||units[0]):subject;
   if(!u)return p;
   const [x,z,h]=u.pose;
   if(profile||looking){
    p=profile?cabinFrame(u.type,u.pose,aspect,profile):passenger(u.type,u.pose,aspect,view);
   }else{
    p=exterior(u.type,u.pose,aspect,rotate,u.open);
    if(tilt){p[4]=tilt;p[0]=Math.max(7.15,aspect*3.8)}
   }
  }
  if(book&&!tall){p[0]*=1.34;p[6]*=1.21}
  return p
 }
 let shift=0;
 function transition(sec=1.16){
  const to=target(),end=book&&!tall?-.203:0;
  to[3]=live[3]+degrees(to[3]-live[3]);
  if(reduced.matches||!sec){live=to;shift=end;travel=null}
  else travel={src:live,dst:to,t:0,len:sec,left:shift,end};
  invalidate(false)
 }
 function lens(){
  const [width,x,z,a,b,h,fov,y]=live;
  const d=width/(2*aspect*Math.tan(fov*rad*.5)),el=b*rad,az=a*rad;
  camera.fov=fov;
  const t=vec(x,h,z);
  camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(d).add(t);
  const cropped=subject&&!profile&&!trip&&!travel;
  camera.near=looking?.012:Math.max(.09,(d-32)*.12);
  camera.far=Math.max(250,d+110);
  const arch=yard.stone.getObjectByName('Citadel');
  if(arch){
    const cut=!!subject&&camera.position.z<1.1&&subject.pose[1]>2.2;
    if(arch.visible===cut){arch.visible=!cut;shadows=true}
  }
  yard.city.update(camera,t,sunset.value,units.length);
  yard.hours(sunset.value);
  const focus=subject&&!profile&&!trip;
  const ext=focus?5.2:units.length>9?36:units.length>=4?26:16;
  const fx=focus?subject.pose[0]:-1,fz=focus?subject.pose[1]:ext===16?6.6:ext===26?15:22;
  if(sun.shadow.camera.right!==ext||fx!==sun.target.position.x||fz!==sun.target.position.z){
    sun.target.position.set(fx,0,fz);sun.position.set(fx-16,15,fz+2.12);
    sun.shadow.normalBias=focus?.004:.013;sun.shadow.radius=focus?2.15:1.56;
    const shadowSize=economical||tall?1024:focus?1536:1280;
    if(sun.shadow.mapSize.x!==shadowSize){
     sun.shadow.mapSize.setScalar(shadowSize);sun.shadow.map?.dispose();sun.shadow.map=null
    }
    Object.assign(sun.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext,far:80});sun.shadow.camera.updateProjectionMatrix();shadows=true
  }
  camera.lookAt(t);
  if(subject&&!profile&&!trip){
   if(looking){
   camera.rotateOnWorldAxis(camera.up,headX*rad);camera.rotateX(clamp(headY-b,-85,85)*rad+el);
   }
   camera.fov=2*Math.atan(Math.tan(fov*rad*.5)/zoom)/rad;
  }
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8]=-2*shift-offsetX;
  camera.projectionMatrix.elements[9]=2*y-offsetY;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
  scene.fog.near=Math.max(28,d+13);scene.fog.far=scene.fog.near+45;
  for(const car of units){
   car.shade.userData.pool.visible=car.angle>.005;
   for(const part of car.tiny)part.visible=(car===subject||width<12)&&(!car.movingShell||part.userData.fitting);
   for(const wheel of car.body.userData.wheels)wheel.steer.visible=!(car===subject&&looking&&!travel&&!profile&&!trip);
  }
  // A cutaway keeps the gate and neighbouring cars behind the visitor out of the lens.
  for(const other of units){
   if(other===subject||!subject||trip||profile||other.run)continue;
   const local=other.group.position.clone().sub(t);
   const v=camera.position.clone().sub(t).normalize();
   const hide=(!looking||!!travel)&&local.dot(v)>0&&local.clone().cross(v).length()<(other.type==='vclass'?4.5:4.18)&&(!travel||travel.t/travel.len>.35);
   if(other.group.visible===hide){other.group.visible=!hide;shadows=true}
  }
 }
 function project(p){
  const v=p.project(camera);
  return [(v.x+1)*.5,(1-v.y)*.5]
 }
 const spots=()=>units.map((u,i)=>{
  const [x,z,a]=u.pose,[cx,cy]=project(vec(x,.8,z)),p=project(vec(x+Math.sin(a)*2.64,.77,z+Math.cos(a)*2.64)),q=project(vec(x-Math.sin(a)*2.64,.77,z-Math.cos(a)*2.64));
  return {type:u.type,i,x:cx,y:cy,front:p,rear:q,visible:u.group.visible&&z>-1}
 });
 function readyState(){
  return !upgrading&&hour===afterDark&&!travel&&!beginning&&!sequence&&!units.some(u=>u.run||u.settle>0||u.angle!==u.open||u.driver!==u.front)&&!exits.length
 }
 const elapsedRoad=()=>units.some(u=>u.run)||exits.length>0;
 function reset(types){
  [...units,...exits].forEach(release);exits=[];
  const goals=bays(types.length,tall);
  units=types.map((type,i)=>allocate(type,goals[i],grade(goals[i],types.length)));
  for(const [i,u] of units.entries()){u.open=!i&&!subject&&types.length<=3&&u.type==='rolls'?.926:0;hinge(u,0,true)}
  nowShowing=types;sequence=undefined;beginning=false;elapsed=0;settled=false;
  transition(0);invalidate()
 }
 function commit(types){
  if(reduced.matches||types.length>12||units.length>12){reset(types);return}
  const n=types.length,old=units.slice(),p=bays(n,tall),keepLead=n&&n<=9&&(n===1||n===3&&old.length===1||n>=7)&&old.length!==2&&old[0]?.type===types[0]&&old.length<=3;
  // A short departure clears each lane before the next column reaches it.
  // Cars already in the gate complete their steering arc before a new dispatch.
  elapsed=0;nowShowing=types;settled=false;
  const next=[],keepEscort=keepLead&&n>=7&&old[1]?.type===types[1]&&old.length===3;
  for(const [i,u] of old.entries()){
   u.group.visible=true;u.open=u.front=0;
   if((keepLead&&!i)||(keepEscort&&i===1))continue;
   const [x,z,a]=u.pose;
   const dir=x<-2?-1:1;
   const end=x+dir*(old.length<=3?4.46:1.25);
   const right=old.length<=3&&old.length>=2&&i===old.length-1;
   send(u,[right?(n<=2?x+8:6.24):Math.min(6.24,end),z+(right&&n<=2?13:43),dir*.065],.15+Math.max(0,old[0].pose[1]-z)*.034,2.37,'leave');
   exits.push(u)
  }
  let pos=0,last=0;
  types.forEach((type,i)=>{
   if((keepLead&&i===0)||(keepEscort&&i===1)){
    const u=old[i],d=Math.hypot(p[i][0]-u.pose[0],p[i][1]-u.pose[1]);
    if(d>.07)send(u,p[i],n>3?(!tall&&!i?.075:.48):.28,Math.min(2.6,.7+d*.126),'place');
    next.push(u);return
   }
   const k=pos++,start=(old.length>=10?2.19:old.length>3?1.9:old.length>=2?(keepLead?.98:1.9):.29)+k*(n<=3?1.04:.57)+Math.max(0,i-3)*(tall?.135:.082)+(tall&&n>=9&&i===n-1?.39:0);
   const u=allocate(type,[0,-3.29,0],grade(p[i],n));
   const duration=(p[i][1]+3.29)*.089+1;
   u.group.visible=false;
   send(u,p[i],start,duration,'arrive');
   last=Math.max(last,start+duration);
   next.push(u)
  });
  units=next;
  sequence={release:Math.max(last,.39)};
  transition(n>3?2.15:1.64);callbacks.arranged?.(types);
  invalidate()
 }
 function interrupt(){
  if(beginning){
   const last=units.at(-1);if(last?.run){placed(last,last.run.track.sample(1));last.run=null;last.body.rotation.x=0}
   beginning=false;sequence=null;invalidate()
  }
 }
 async function dispatch(types,instant=false){
  const token=++serial;
  interrupt();requested=types;prepared=false;settled=false;
  if(subject)leave();
  const goals=bays(types.length,tall);
  const list=await Promise.all(types.map((type,i)=>prime(type,grade(goals[i],types.length))));
  if(token===serial)types.forEach((type,i)=>assets[type]=list[i]);
  if(token!==serial)return;
  prepared=true;desired=types;
  if(instant||reduced.matches){reset(types);return}
  if(close(nowShowing,types)&&!sequence&&!elapsedRoad()){invalidate();return}
  delay=.105;invalidate()
 }
 function update(t){
  running=false;if(!active)return;
  let dt=Math.max(0,(t-(lastTime||t))*.001);lastTime=t;
  dt=Math.min(dt,.125);
  const instant=reduced.matches;
  if(dt&&dt<.11&&(!settled||t-lastGesture<180))average=average*.95+dt*.05;
  let moving=dirty;
  if(hour!==afterDark||sunset.value!==ease(hour)){
    hour=instant?afterDark:towards(hour,afterDark,dt*.67);
    sunset.value=ease(hour);moving=true;
  }
  // A superseded convoy finishes its existing paths at a faster pace. A
  // newer key press replaces the queued destination without resetting poses.
  if(!beginning&&elapsedRoad()&&prepared&&!close(nowShowing,desired))dt*=2.19;
  if(beginning){
   elapsed+=dt;
   if(elapsed>1.48&&units[0]?.type==='rolls')units[0].open=.926;
   if(elapsed>2.33)beginning=false
  }else elapsed+=dt;
  if(prepared&&!beginning&&!close(nowShowing,desired)&&!elapsedRoad()&&!subject&&!trip&&!profile){
   delay-=dt;
   if(delay<=0)commit(desired);
   moving=true
  }
  if(sequence&&!elapsedRoad()&&elapsed>=sequence.release){
   sequence=null;
   if(!subject&&units.length>0&&units.length<=3&&units[0].type==='rolls')units[0].open=.96
  }
  for(const u of [...units,...exits]){
   const driven=tickDrive(u,dt),lit=hinge(u,dt,instant);
   u.body.userData.illuminate(sunset.value,u.light);
   if(driven||lit){moving=true;shadows=true}
  }
  exits=exits.filter(u=>{if(!u.run)release(u);return !!u.run});
  if(travel){
   const v=travel;
   v.t+=dt;const t=clamp(v.t/v.len),k=ease(t);
   live=v.src.map((val,i)=>mix(val,v.dst[i],k));
   shift=mix(v.left,v.end,k);
   if(t===1||instant){live=v.dst;travel=null;shift=v.end}
   moving=true
  }
  const calm=readyState()&&close(nowShowing,requested)&&prepared;
  if(!instant&&(!calm||!subject&&t-lastRender>380)&&!document.hidden){
   tree.position.x=-4.65+Math.sin(t*.00036)*.097;
   grove.rotation.y=1.8+Math.sin(t*.00052)*.012;
   moving=true
  }
  if(moving||dirty||!settled||scaled||!instant&&t-lastGesture<210){
   if(instant||(calm&&t-lastGesture>170))scaled=false;
   else if(average>.019)scaled=true;
   // Keep driver instruments at full resolution after the gesture. During
   // long shots the pixel budget also includes the cars reflected behind.
   const crowded=units.length>6&&subject&&!tall;
   const ratio=scaled?quality*(quality>1.45?.72:crowded?.69:.79):quality;
   if(Math.abs(renderer.getPixelRatio()-ratio)>.02)renderer.setPixelRatio(ratio);
   const inMotion=!instant&&(!calm||t-lastGesture<165);
   for(const u of units){
    if(u===subject&&!u.level&&!u.motion){
     const shell=readyAssets.get(cacheKey(u.type,1));
     if(shell){u.motion=touring(u,shell);boundStones(T,u.group,{vehicle:true,facades:24})}
    }
    // Keep the full interior throughout. The near shell also covers
    // the distant part of a travelling shot up to the door opening.
    u.movingShell=!!(u.motion&&u===subject&&inMotion&&zoom<1.42&&(!looking||travel&&live[0]>4.8));
    u.motion?.(u.movingShell,sunset.value)
   }
   lens();
   // The architecture is static. Reuse its shadow projection between
   // updates and always resolve a final map at the end of motion.
   const shadow=shadows&&(calm||instant||t-lastShadow>(units.length>=4?92:62));
   if(shadow){lastShadow=t;shadows=false}
   // With a narrow field of view cull each neighbour independently.
   // This also lets mirrors see cars outside the main camera cutaway.
   fleet(units,units.length>3&&!subject&&!profile&&!trip);
   reflect(!profile&&!trip&&subject?.level===0?subject:null,camera,sunset.value,{motion:!calm||t-lastGesture<160,changed:shadow||!calm&&elapsedRoad(),low:tall||economical,units,time:t});
   renderer.shadowMap.needsUpdate=shadow;
   renderer.render(scene,camera);lastRender=t;dirty=false;
   if(!subject&&!trip&&!profile&&(!calm||!settled))callbacks.positions(spots());
   if(trip||profile){
    const source=profile?(units.find(u=>u.type==='rolls')||units[0]):null;
    callbacks.portal?.(1-(travel?1-clamp(travel.t/travel.len):0),profile?null:[project(vec(0,4.13,.1)),project(vec(-1.78,1.91,.1)),project(vec(1.78,1.91,.1)),project(vec(0,0,.1))])
   }
  }
  if(calm&&!settled){settled=true;refreshLOD();evict();callbacks.rest?.(nowShowing)}
  if(!calm)settled=false;
  if(active&&(!instant&&!subject||!calm||dirty||!instant&&moving&&(scaled||t-lastGesture<170))&&!running){running=true;requestAnimationFrame(update)}
 }
 function show(i){
  interrupt();
  const u=units[i];if(!u)return;
  if(elapsedRoad())reset(nowShowing);
  centre();
  const marker=++promotion;
  if(!readyAssets.has(cacheKey(u.type,1)))prime(u.type,1).catch(()=>{});
  upgrading=true;
  const focus=units[i];
  prime(focus.type,0).then(()=>{
   if(marker!==promotion||subject!==focus)return;
   swap(focus,0);upgrading=false;invalidate();
   if(subject)prepare(subject.body);
  }).catch(err=>{if(marker===promotion){upgrading=false;invalidate();console.warn('Close-up unavailable',err.message)}});
  subject=units[i];looking=false;tilt=0;view='row';rotate=subject.type==='vclass'?39:subject.type==='w221'?36:41;
  units.forEach(v=>{v.open=v.front=0;v.group.visible=true});
  transition(1.18);invalidate()
 }
 function leave(){
  ++promotion;upgrading=false;centre();
  subject=null;looking=false;profile=trip=0;
  for(const [i,v] of units.entries()){v.group.visible=true;v.front=0;v.open=(!i&&v.type==='rolls'&&units.length<4)?.926:0}
  transition();invalidate()
 }
 function entrance(bio){
  interrupt();
  if(elapsedRoad())reset(nowShowing);
  profile=bio?1:0;trip=bio?0:1;
  const driver=units.find(v=>v.type==='rolls')||units[0];
  units.forEach(u=>{u.open=0;u.front=bio&&u===driver?.95:0});
  transition(bio?1.34:1.89);invalidate()
 }
 function azimuth(angle,height=0){
  if(!subject)return;
  looking=false;rotate=angle;tilt=height||0;transition(0)
 }
 function turn(delta,snap=false){
  tilt=0;
  if(!subject)return;
  if(snap)lastGesture=performance.now();if(looking)looking=false;
  rotate=(rotate+delta+360)%360;
  transition(snap?0:.62)
 }
 function door(value){
  if(!subject)return false;
  if(!looking)centre();tilt=0;subject.open=(value??!subject.open)?1:0;
  if(!subject.open&&looking){looking=false;view='row';transition(.75)}
  else if(subject.open&&!looking){rotate=approach(subject.type);transition(.88)}
  if(reduced.matches)hinge(subject,0,true);invalidate();return !!subject.open
 }
 function cabin(point){
  if(!subject)return false;
  centre();const change=looking&&point;
  looking=point?true:!looking;view=point||'row';
  if(looking){door(true);rotate=approach(subject.type)}
  transition(change?0:1.28);return looking
 }
 function resize(){
  const portrait=tall;size();
  if(portrait!==tall){
   const interested=units.indexOf(subject),open=subject?.open;
   subject=null;reset(nowShowing);subject=units[interested];
   if(subject){
    subject.open=open;hinge(subject,0,true);
    const prev=subject,mark=++promotion;upgrading=true;
    prime(prev.type,0).then(()=>{if(mark===promotion&&subject===prev){swap(prev,0);upgrading=false;invalidate()}}).catch(()=>{if(mark===promotion){upgrading=false;invalidate()}})
   }
  }else refreshLOD();
  transition(0)
 }
 size();
 await dispatch(initial,true);
 if(!reduced.matches&&initial.length===3&&initial[0]==='rolls'&&!callbacks.touched()&&initial[2]==='maybach'){
  const car=units[2],end=[...car.pose];placed(car,[end[0]-Math.sin(end[2])*.72,end[1]-.72,end[2]]);
  send(car,end,.46,1.07,'place');units[0].angle=units[0].open=.926;hinge(units[0],0,true);beginning=true;settled=false
 }
 for(const [i,u] of units.entries())if(!i&&u.type==='rolls'&&initial.length===3&&!beginning){u.open=.926;hinge(u,0,true)}
 renderer.shadowMap.needsUpdate=true;lens();
 if(renderer.compileAsync)await renderer.compileAsync(scene,camera);
 renderer.render(scene,camera);callbacks.positions(spots());
 if(!economical)requestAnimationFrame(()=>{if(active)prepare(scene)});
 const api={pan,magnify,centre,warm,azimuth,setNight,dispatch,show,leave,door,turn,cabin,entrance,interrupt,resize,book:b=>{book=b;interrupt();transition(.64)},pause:b=>{active=!b;lastTime=0;if(active)invalidate()},get ready(){return prepared&&readyState()&&close(nowShowing,requested)},get state(){return {poses:units.map(u=>u.pose),types:nowShowing,door:subject?.open,looks:looking,spots:spots(),mirrors:reflect.info(),calls:renderer.info.render.calls+reflect.info().calls,cam:live,entry:beginning,night:sunset.value,view,detail:units.map(u=>u.level),head:[headX,headY,zoom],memory:{...renderer.info.memory},triangles:renderer.info.render.triangles+reflect.info().triangles}}};
 reduced.addEventListener('change',()=>{if(reduced.matches){if(!subject)reset(desired);else{hinge(subject,0,true);transition(0)}}invalidate()});
 return api
}
