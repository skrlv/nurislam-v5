import {vehicle} from './loader.js';
import {upholster} from './trim.js';
import * as T from './vendor/three.js';
const pending=new Map();
const mask=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
import {finish,nightLights} from './enamel.js';
const clamp=n=>Math.min(1,Math.max(0,n));
export const names={rolls:'Rolls-Royce Ghost',maybach:'Mercedes-Maybach',w221:'Mercedes-Benz W221',w222:'Mercedes-Benz W222',w223:'Mercedes-Benz W223',vclass:'Mercedes-Benz V-Класс'};
export function loadCar(type,level=0){
 const id=type+level;
 if(!pending.has(id)){
  const task=vehicle(type,level).then(async car=>{
   car.userData.lod=level;
   car.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material=finish(o.material);
    o.castShadow=level<2&&/Obsidian|Tyre|Vulcanised|Cabin Nappa|Cabin Charcoal/.test(m.name);
    o.receiveShadow=true;
    if(m.name==='Smoke')o.renderOrder=3;
    if(/Headlamp glass|Lens/.test(m.name))o.renderOrder=2;
   });
   if(!level)await upholster(car);
   return car
  }).catch(e=>{pending.delete(id);throw e});
  pending.set(id,task);
 }
 return pending.get(id)
}
export function mount(original){
 const car=original.clone(),type=car.name;
 const door=car.getObjectByName('rear'),driver=car.getObjectByName('driver'),closed=door.position.clone();
 const brakes=[],wheels=[];
 car.traverse(o=>{
  if(/^steer_[FR][LR]$/.test(o.name)){
   const spin=o.children.find(x=>x.name==='spin_'+o.name.slice(6));
   if(!spin||!o.userData.radius)throw Error('Wheel pivot missing '+o.name);
   wheels.push({steer:o,spin,front:o.userData.front,radius:o.userData.radius})
  }
  if(o.material?.name==='Taillight'){o.material=o.material.clone();o.material.emissive.setHex(0xff0201);o.material.emissiveIntensity=.12;brakes.push(o.material)}
 });
 const setDoor=(amount,front=false)=>{
  const t=clamp(amount);
  if(front)driver.rotation.y=-1.16*t;
  else if(type==='vclass'){door.position.x=closed.x+.224*clamp(t*4);door.position.z=closed.z-1.254*clamp((t-.15)/.85)}
  else door.rotation.y=(type==='rolls'?1.36:-1.17)*t
 };
 Object.assign(car.userData,{door,driver,wheels,brakes,setDoor,handwheel:car.getObjectByName('handwheel')});
 if(car.userData.lod>=2){
  const l=car.userData.length,w=car.userData.width,h=car.name==='vclass'?1.86:1.46;
  for(const [length,width,height,y,z] of [[l*.958,w*.965,.75,.53,.01],[l*(car.name==='vclass'?.77:.535),w*.84,h-.9,(h+.89)/2,-.23]]){
   const g=new T.BoxGeometry(width,height,length);
   const o=new T.Mesh(g,mask);o.name='Shadow hull';o.position.set(0,y,z);o.castShadow=true;car.add(o)
  }
 }
 car.userData.illuminate=nightLights(car);car.userData.illuminate(0);
 return car
}
import {forgetDetail} from './loader.js';
export function releaseDetail(type,car){
 pending.delete(type+0);forgetDetail(type);
 const unique=new Set();
 car.traverse(o=>{if(o.isMesh){
  unique.add(o.geometry);unique.add(o.material);
  for(const texture of Object.values(o.material))if(texture?.isTexture&&!texture.userData.sharedTrim)unique.add(texture)
 }});
 for(const resource of unique)resource.dispose()
}
