import * as T from './vendor/three.js';
import {carFile} from './loader.js';
import {pattern,depth} from './v5/materials.js';
const reader=new T.TextureLoader(),textures=new Map();
let gpu;
export function initTrim(renderer){
 if(!gpu&&typeof Worker!=='undefined'&&typeof WebAssembly!=='undefined'){
  gpu=new T.KTX2Loader().setTranscoderPath('vendor/basis/').setWorkerLimit(2).detectSupport(renderer)
 }
}
function request(file,screen=false){
 if(!textures.has(file)){
  const path='trim/'+file;
  const job=screen?reader.loadAsync(path+'.png'):gpu?Promise.race([gpu.loadAsync(path+'.ktx2'),new Promise((_,reject)=>setTimeout(reject,4800))]).catch(()=>reader.loadAsync(path+'.webp')):reader.loadAsync(path+'.webp');
  textures.set(file,job.then(t=>{
   t.userData.sharedTrim=true;t.flipY=false;t.anisotropy=4;
   if(!screen)t.wrapS=t.wrapT=T.RepeatWrapping;
   t.colorSpace=(screen||file.endsWith('base'))?T.SRGBColorSpace:T.NoColorSpace;
   return t
  }))
 }
 return textures.get(file)
}
async function dress(m,type){
 if(m.name==='Cabin Cluster'||m.name==='Cabin Display'){
  const key=m.name.split(' ')[1].toLowerCase();
  m.emissiveMap=await request(carFile(type)+'-'+key,true);
  m.color.setHex(0x030506);m.emissive.setHex(0xffffff);m.emissiveIntensity=type==='rolls'&&key==='cluster'?.83:1.27;m.roughness=.22;m.envMapIntensity=.15;
 }else if(pattern(carFile(type),m.name)&&!m.map&&!m.normalMap){
  const key=pattern(carFile(type),m.name);
  const [map,normal,orm]=await Promise.all(['base','normal','orm'].map(k=>request(key+'-'+k)));
  m.map=map;m.normalMap=normal;m.normalScale.setScalar(depth(key));
  m.aoMap=orm;m.aoMapIntensity=.71;m.roughnessMap=orm;m.roughness=key==='walnut'?.8:.97;m.metalness=0;
  if(key==='walnut')m.color.setHex(({rolls:0xb88c7b,w221:0xedb597,w222:0xb49882,maybach:0xcda680,w223:0x715f56,vclass:0x725e53})[type]);
  else if(key!=='velvet')m.color.multiplyScalar(1.03);
 }
 m.needsUpdate=true
}
export async function upholster(body){
 const used=new Set();
 body.traverse(o=>{
  if(!o.isMesh||!o.geometry.attributes.uv)return;
  if(pattern(carFile(body.name),o.material.name)||/^Cabin (Display|Cluster)$/.test(o.material.name))used.add(o.material)
 });
 await Promise.all([...used].map(m=>dress(m,body.name).catch(e=>console.warn('Trim',m.name,e.message))))
}
