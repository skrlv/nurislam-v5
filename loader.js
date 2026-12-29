import { GLTFLoader, MeshoptDecoder } from './vendor/three.js';
const web=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const carFile=key=>({rolls:'ghost',maybach:'s680'}[key]||key);
async function load(path){
 try{return await web.loadAsync(path)}
 catch{await new Promise(resolve=>setTimeout(resolve,550));return web.loadAsync(path)}
}
export async function model(key){return load('mesh/'+carFile(key)+'.glb')}
const models=new Map();
function source(key,layer){
 const path='mesh/'+layer+'/'+carFile(key)+'.glb';
 if(!models.has(path))models.set(path,load(path).then(g=>{
  const root=g.scene.getObjectByName(key);
  if(!root)throw Error('Vehicle root missing '+key);
  return root
 }).catch(e=>{models.delete(path);throw e}));
 return models.get(path)
}
export async function vehicle(key,level){
  const [shell,fittings]=await Promise.all([source(key,'lod'+level),source(key,level===0?'hd':'proxy')]);
  const body=shell.clone(),inside=fittings.clone();
  inside.traverse(o=>{if(o.isMesh)o.userData.fitting=true});
  for(const node of [...inside.children]){
   if(node.name==='driver'||node.name==='rear'){
    const pivot=body.getObjectByName(node.name);
    for(const c of [...node.children])pivot.add(c)
   }else body.add(node)
  }
  return body
}
// The detailed pair has no geometry in common with a distant shell.
export function forgetDetail(type){
 for(const layer of ['lod0','hd'])models.delete('mesh/'+layer+'/'+carFile(type)+'.glb')
}
