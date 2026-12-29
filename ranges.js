const vehicleBounds=new WeakMap();
// Prepare once. Indexed geometry only, one draw per visible static stone mesh.
// Group triangles in adjacent strips. A conservative frustum walk finds the
// first and last strip contributing pixels without generating new indices.
// Each clone shares a sorted index with its siblings. Restore the full range
// after rendering so shadows and reflection capture see unchanged geometry.
export function boundStones(T,scene,{paving=12,facades=32,vehicle=false}={}){
 const objects=[],plans=new Map(),clip=new T.Matrix4(),planes=new T.Frustum();
 let active=0,indices=0;
 scene.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.userData.bounded||!o.geometry.index||o.geometry.groups.length||Array.isArray(o.material))return;
  if(!vehicle&&!['Esplanade','Barbican','Vault','Split limestone','Oak and iron','Olive leaves','Twisted trunk and roots'].includes(o.name))return;
  objects.push(o)
 });
 function prepare(g,ground){
  const p=g.attributes.position,a=g.index.array,n=a.length/3;
  if(n<4400&&!ground)return null;
  if(g.drawRange.start!==0||g.drawRange.count!==Infinity)return null;
  if(!g.boundingBox)g.computeBoundingBox();
  const box=g.boundingBox,dx=box.max.x-box.min.x,dz=box.max.z-box.min.z;
  const nx=ground?paving:dx>=dz?facades:1,nz=ground?paving:dz>dx?facades:1;
  if(nx*nz===1)return null;
  const xs=nx/(dx||1),zs=nz/(dz||1);
  const counts=new Uint32Array(nx*nz),cells=new Uint16Array(n);
  for(let i=0,j=0;i<a.length;i+=3,j++){
   const v0=a[i],v1=a[i+1],v2=a[i+2];
   const x=Math.max(0,Math.min(nx-1,Math.floor(((p.getX(v0)+p.getX(v1)+p.getX(v2))/3-box.min.x)*xs)));
   const z=Math.max(0,Math.min(nz-1,Math.floor(((p.getZ(v0)+p.getZ(v1)+p.getZ(v2))/3-box.min.z)*zs)));
   const k=x+z*nx;cells[j]=k;counts[k]+=3
  }
  const index=new a.constructor(a.length);indices+=index.byteLength;
  let offset=0;
  const strip=Array.from(counts,len=>{const start=offset;offset+=len;return {start,end:offset,box:new T.Box3()}});
  counts.fill(0);
  for(let i=0,j=0;i<a.length;i+=3,j++){
   const k=cells[j],d=strip[k].start+counts[k];counts[k]+=3;
   index[d]=a[i];index[d+1]=a[i+1];index[d+2]=a[i+2]
  }
  const pt=new T.Vector3(),bounds=[];
  for(const b of strip){
   if(b.start===b.end)continue;
   for(let i=b.start;i<b.end;i++)b.box.expandByPoint(pt.fromBufferAttribute(p,index[i]));
   b.box.expandByScalar(.003);bounds.push(b)
  }
  function tree(start,end){
   if(start+1===end)return bounds[start];
   const mid=(start+end)>>1,a=tree(start,mid),b=tree(mid,end);
   return {start:a.start,end:b.end,box:a.box.clone().union(b.box),a,b}
  }
  const root=tree(0,bounds.length);
  g.setIndex(new T.BufferAttribute(index,1));
  return root
 }
 function first(node){
   if(!planes.intersectsBox(node.box))return -1;
   if(!node.a)return node.start;
   const a=first(node.a);return a<0?first(node.b):a;
 }
 function last(node){
   if(!planes.intersectsBox(node.box))return -1;
   if(!node.a)return node.end;
   const b=last(node.b);return b<0?last(node.a):b;
 }
 for(const o of objects){
   const g=o.geometry;
   if(!plans.has(g)){
    if(vehicle&&!vehicleBounds.has(g))vehicleBounds.set(g,prepare(g,false));
    plans.set(g,vehicle?vehicleBounds.get(g):prepare(g,o.name==='Esplanade'))
   }
   const plan=plans.get(g);if(!plan)continue;
   active++;o.userData.bounded=true;
   const before=o.onBeforeRender,after=o.onAfterRender;
   o.onBeforeRender=function(renderer,scene,cam,geometry,material,group){
     before.call(this,renderer,scene,cam,geometry,material,group);
     clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(this.matrixWorld);
     planes.setFromProjectionMatrix(clip);
     const start=first(plan);
     if(start===-1)geometry.setDrawRange(0,0);
     else geometry.setDrawRange(start,last(plan)-start)
   };
   o.onAfterRender=function(renderer,scene,cam,geometry,material,group){
     geometry.setDrawRange(0,Infinity);after.call(this,renderer,scene,cam,geometry,material,group)
   }
 }
 return {active,indices}
}
