// Mirrors in metres. The observer is reflected in each mirror's plane and
// an asymmetric frustum covers only the glass. For convex inserts the virtual
// pupil moves towards the centre (paraxial spherical mirror approximation).
import * as T from './vendor/three.js';
import {mounts} from './v5/wings.js';
import {eyes} from './cabin.js';
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0);
const convert=([x,y,z])=>V(x,z,-y);
const faceMat=()=>new T.ShaderMaterial({
 side:T.DoubleSide,
 uniforms:{reflection:{value:null},optics:{value:new T.Matrix4()},dim:{value:1},mask:{value:0}},
 vertexShader:`uniform mat4 optics;
 varying vec4 projected;varying vec2 tex;
 void main(){
  vec4 v=modelMatrix*vec4(position,1.);
  tex=uv;projected=optics*v;
  gl_Position=projectionMatrix*viewMatrix*v;
 }`,
 fragmentShader:`uniform sampler2D reflection;uniform float dim;uniform float mask;
 varying vec4 projected;varying vec2 tex;
 void main(){
  if(mask>.5){
   vec2 edge=abs(tex-.5)*vec2(3.98,1.)-vec2(1.85,.36);
   if(length(max(vec2(0.),edge))>.14)discard;
  }
  vec2 uv=.5+.5*projected.xy/projected.w;
  vec3 reflected=texture2D(reflection,clamp(uv,.002,.998)).rgb;
  gl_FragColor=vec4(reflected*vec3(.88,.934,.954)+vec3(.014,.018,.022)*dim,1.);
  #include <colorspace_fragment>
 }`
});
function socket(car,slot){
 const type=car.type,mid=slot==='centre',left=slot==='left',van=type==='vclass',x=left?1:-1;
 const record=mounts[type]?.[slot];
 const centre=mid?V(0,van?1.601:type==='rolls'?1.239:1.219,van?1.058:.533):
  record?convert(record.center):V(1.064*x,van?1.281:1.099,van?.873:.572);
 const w=mid?.223:record?.width||.19,h=mid?.056:record?.height||.093;
 const eye=V(...eyes[type][0]);
 // Toe-in is set from the driver's eyes, then remains rigid in door space.
 const centreline=mid?V(-.02,centre.y-(van?.34:.085),-4.36):V(x*2.92,centre.y-.45,-6.05);
 const n=eye.sub(centre).normalize().add(centreline.sub(centre).normalize()).normalize();
 // The insert is adjustable within the fixed door housing. Keep the measured
 // seat angle when it matches the required optical axis.
 if(!mid&&record?.normal){
  const physical=convert(record.normal).normalize();
  if(n.dot(physical)>.94)n.lerp(physical,.1).normalize()
 }
 const anchor=left?car.body.userData.driver:car.body;
 let face,pieces=[];
 const mat=faceMat();
 if(mid){
  face=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  face.name='Mirror · cabin';face.position.copy(centre);face.rotation.y=Math.PI;
  anchor.add(face);mat.uniforms.mask.value=1;
 }else{
  const parts=[];
  car.body.traverse(o=>{if(o.isMesh&&o.material.name==='Wing Glass '+(left?'L':'R'))parts.push(o)});
  if(!parts.length){mat.dispose();return null}
  face=parts[0];
  // Use the actual glass profile from Blender, including its rounded corners.
  mat.name=parts[0].material.name;
  for(const piece of parts){pieces.push([piece,piece.material]);piece.material=mat}
 }
 car.body.updateWorldMatrix(true,true);
 const matWorld=anchor.matrixWorld.clone().invert().multiply(car.body.matrixWorld);
 const local=centre.clone().applyMatrix4(matWorld),normal=n.clone().transformDirection(matWorld);
 const radius=mid?Infinity:(record?.radius||1.65);
 face.visible=false;
 return {slot,anchor,local,normal,face,mat,w,h,radius,mid,pieces}
}
function image(size,mid){
 const ratio=mid?3.72:1.94;
 const rt=new T.WebGLRenderTarget(size,Math.round(size/ratio),{depthBuffer:true,type:T.UnsignedByteType});
 rt.texture.name='Mirror '+size;return rt
}
function project(cam,eye,c,n,mirror){
 const a=c.clone().sub(eye),distance=a.length();
 // Mirror eye in tangent plane: E' = E - 2 ((E-C) . N) N.
 const reflected=a.normalize().reflect(n);
 const d=distance/(1+2*distance/mirror.radius);
 cam.position.copy(c).addScaledVector(reflected,-d);
 cam.up.copy(Y);
 cam.lookAt(cam.position.clone().add(n));cam.updateMatrixWorld();
 const m=c.clone().applyMatrix4(cam.matrixWorldInverse);
 // A clip plane coincident with the glass blocks the wrong side of the car.
 const depth=Math.max(.008,-m.z),near=Math.max(.006,depth+(mirror.mid?.11:.008));
 const halfWidth=mirror.w*(mirror.mid?.62:.67);
 const halfHeight=mirror.h*(mirror.mid?.86:.84);
 const k=near/depth;
 cam.near=near;cam.far=92;
 cam.projectionMatrix.makePerspective((m.x-halfWidth)*k,(m.x+halfWidth)*k,(m.y+halfHeight)*k,(m.y-halfHeight)*k,near,cam.far);
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 mirror.mat.uniforms.optics.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
}
export function rearView(scene,renderer){
 const camera=new T.PerspectiveCamera(),screen=new T.Matrix4(),frustum=new T.Frustum();
 let current=null,glass=[],updates=0,calls=0,triangles=0;
 function dispose(){
  for(const m of glass){
   m.target?.dispose();m.target=null;
   if(m.mid){m.face.removeFromParent();m.face.geometry.dispose()}
   for(const [piece,material] of m.pieces){piece.material=material;piece.visible=true}
   m.mat.dispose()
  }
  current=null;glass=[]
 }
 function tick(car,main,light,{motion=false,changed=false,low=false,units=[],time=performance.now()}={}){
  calls=0;triangles=0;
  if(current!==car){
   dispose();if(!car)return;
   current=car;
   for(const id of ['centre','left','right']){
    let original;
    car.body.traverse(o=>{if(o.material?.name==='Wing Glass '+(id==='left'?'L':'R'))original=o.material});
    const m=socket(car,id);
    if(m){if(!m.mid)m.previous=original;glass.push(m)}
   }
  }
  if(!car||!glass.length)return;
  car.group.updateMatrixWorld(true);
  screen.multiplyMatrices(main.projectionMatrix,main.matrixWorldInverse);
  frustum.setFromProjectionMatrix(screen);
  const prev=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
  const visible=[],due=[],hidden=[],small=[];
  const eye=main.position;
  for(const m of glass){
   const c=m.local.clone().applyMatrix4(m.anchor.matrixWorld);
   const n=m.normal.clone().transformDirection(m.anchor.matrixWorld);
   const v=eye.clone().sub(c);
   const dist=v.length();
   const pixels=m.w*renderer.domElement.height*main.projectionMatrix.elements[5]/(2*Math.max(.025,dist));
   const sees=pixels>9&&v.dot(n)>dist*.055&&frustum.intersectsSphere(new T.Sphere(c,m.w*.55));
   m.face.visible=false;for(const [piece] of m.pieces)piece.visible=false;
   if(!sees)continue;
   visible.push(m);
   const size=pixels<90?128:pixels<215||low?256:512;
   const stale=!m.last||m.last.eye.distanceToSquared(eye)>1e-6||m.last.c.distanceToSquared(c)>1e-7||
    m.last.n.dot(n)<.999999||Math.abs(m.last.light-light)>.003||m.last.width!==size||changed;
   if(!m.target||stale&&(!motion||time-m.last?.time>(low?112:70)))due.push({m,c,n,size})
  }
  if(due.length){
   try{
    renderer.shadowMap.needsUpdate=false;
    // Hard-to-resolve glyphs, spokes, motor parts and threads disappear below
    // a pixel in the virtual camera. Retain the seats, real glass and body.
    car.body.traverseVisible(o=>{
     if(o.isMesh&&/Microtext|Knurl|Buckle|Piping|Tread|Legends|Acoustic|Rotor|Brake disc|Brake caliper|Belt stitch|Cabin Display|Cabin Cluster/.test(o.material.name)){
      o.visible=false;small.push(o)
     }
    });
    for(const u of units)if(u!==car&&!u.group.visible&&!u.run){u.group.visible=true;hidden.push(u.group)}
    for(const {m,c,n,size} of due){
     if(!m.target||m.target.width!==size){
      m.target?.dispose();m.target=image(size,m.mid);m.mat.uniforms.reflection.value=m.target.texture
     }
     project(camera,eye,c,n,m);
     m.mat.uniforms.dim.value=1-light*.82;
     renderer.setRenderTarget(m.target);
     renderer.render(scene,camera);
     calls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;updates++;
     m.last={eye:eye.clone(),c,n,light,width:size,time}
    }
   }finally{
    renderer.setRenderTarget(prev);renderer.shadowMap.needsUpdate=shadow;
    for(const group of hidden)group.visible=false;
    for(const o of small)o.visible=true
   }
  }
  for(const m of visible){m.face.visible=!!m.target;for(const [piece] of m.pieces)piece.visible=!!m.target}
 }
 tick.dispose=dispose;
 tick.info=()=>({updates,calls,triangles,active:glass.filter(m=>m.face.visible).map(m=>m.slot),sizes:glass.map(m=>m.target?.width||0)});
 tick.inspect=()=>glass;
 return tick
}
