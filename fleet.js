// One instance stream per shared draw, including the moving wheel joints.
// Leave transparent windows and individual brake lights sorted per car.
import * as T from './vendor/three.js';
export function convoy(scene){
 let entries=[],last=[];
 function clear(){
  for(const [mesh,source] of entries){
   scene.remove(mesh);mesh.dispose();for(const part of source)part.visible=true
  }
  entries=[];last=[]
 }
 return function update(units,enable){
  if(!enable){if(last.length)clear();return}
  if(last.length!==units.length||last.some((car,i)=>car!==units[i])){
   clear();last=units.slice();
   const map=new Map();
   for(const u of units){
    u.body.traverse(o=>{
     if(!o.isMesh||o.material.transparent||!o.visible||o.children.length||o.name==='Shadow hull'||/Taillight|Satin inlay|Tread|Caliper|Brake/i.test(o.material.name))return;
     if(!map.has(o.geometry))map.set(o.geometry,[]);
     map.get(o.geometry).push(o)
    })
   }
   for(const parts of map.values()){
    if(parts.length<2||parts.some(o=>o.material!==parts[0].material))continue;
    const o=parts[0],batch=new T.InstancedMesh(o.geometry,o.material,parts.length);
    batch.castShadow=o.castShadow;batch.receiveShadow=o.receiveShadow;batch.frustumCulled=false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(batch);
    for(const p of parts)p.visible=false;
    entries.push([batch,parts]);
   }
  }
  if(!entries.length)return;
  for(const u of units)u.group.updateMatrixWorld(true);
  for(const [mesh,source] of entries){
   let n=0;
   for(const o of source){
    let live=true;for(let a=o.parent;a&&a!==scene;a=a.parent)if(!a.visible){live=false;break}
    if(live)mesh.setMatrixAt(n++,o.matrixWorld)
   }
   mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;
   if(n){mesh.computeBoundingSphere();mesh.frustumCulled=true}
  }
 }
}
