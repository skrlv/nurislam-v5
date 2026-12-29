// Linear light. The radiance probe is captured in this yard, at the centre
// of the first bay. Reproject the reflection onto its walls and paving.
import * as T from './vendor/three.js';
export const sunset={value:0};
const cache=new WeakMap();
const radiance=T.ShaderChunk.envmap_physical_pars_fragment.replace(
 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,',
 `vec3 ray=reflectVec;
 vec3 origin=coatWorld-vec3(-1.,1.17,7.7);
 vec3 limits=mix(vec3(-18.,-1.17,-7.6),vec3(16.,10.5,33.),step(vec3(0.),ray));
 vec3 t=(limits-origin)/(ray+vec3(.000001));
 float dist=max(.05,min(t.x,min(t.y,t.z)));
 // The open sky is at infinity. Parallax matters most on the gate.
 float factor=(1.-smoothstep(.24,.7,ray.y))*(1.-smoothstep(24.,37.,length(origin)));
 reflectVec=normalize(mix(ray,normalize(origin+ray*dist),.83*factor));
 vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,`);
function clear(m){
 if(m.isMeshPhysicalMaterial)return m;
 const layered=new T.MeshPhysicalMaterial();
 T.MeshStandardMaterial.prototype.copy.call(layered,m);
 layered.defines={STANDARD:'',PHYSICAL:''};
 return layered
}
function shell(m,glass){
 m.color.setHex(glass?0x152632:0x080b11);
 m.roughness=glass?.078:.17;m.metalness=glass?0:.52;
 if(glass){m.transparent=true;m.opacity=.66;m.forceSinglePass=true;m.depthWrite=false}
 else{m.clearcoat=.67;m.clearcoatRoughness=.077}
 m.customProgramCacheKey=()=>glass?'smoked-5':'onyx-5';
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 coatWorld; varying vec3 grainP;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   grainP=transformed;
   vec4 platePosition=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   platePosition=instanceMatrix*platePosition;
   #endif
   coatWorld=(modelMatrix*platePosition).xyz;`);
  s.fragmentShader='varying vec3 coatWorld; varying vec3 grainP;\n'+s.fragmentShader.replace('#include <envmap_physical_pars_fragment>',radiance);
  if(glass)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float inner=1.-smoothstep(.9,2.56,length(vViewPosition));
    float edge=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);
    diffuseColor.a=mix(.57,.076,inner)+edge*.36;
    #include <opaque_fragment>`);
  else s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec3 q=fract(floor(grainP*1140.)*.1031);
    q+=dot(q,q.yzx+33.33);
    float mica=(fract((q.x+q.y)*q.z)-.5)*(1.-smoothstep(.00048,.002,length(fwidth(grainP))));
    roughnessFactor+=.05*mica;
    diffuseColor.rgb*=1.+.15*mica;`)
 }
}
export function finish(original){
 if(cache.has(original))return cache.get(original);
 const name=original.name,coat=name==='Obsidian',glass=name==='Smoke',timber=/Veneer|Piano|Lacquer|Walnut/.test(name);
 const m=coat||timber?clear(original):original;
 cache.set(original,m);cache.set(m,m);
 m.shadowSide=T.DoubleSide;
 if(coat||glass)shell(m,glass);
 else if(m.map||m.normalMap||m.emissiveMap){
  for(const map of [m.map,m.normalMap,m.roughnessMap,m.emissiveMap])if(map)map.anisotropy=4
 }else if(/^Cabin (Instrument Lens|Crystal)$/.test(name)){
  m.transparent=true;m.depthWrite=false;m.forceSinglePass=true;m.opacity=.068;m.roughness=.093;m.metalness=.01;
  if(m.isMeshPhysicalMaterial)m.clearcoat=.065
 }else if(/Lens|Headlamp glass/.test(name)){
  m.roughness=.055;m.metalness=0;m.transparent=true;m.depthWrite=false;m.opacity=.22;m.forceSinglePass=true
 }else if(/Satin|Machined|Brushed|Aluminium/.test(name)){
  m.roughness=.339;m.metalness=.91
 }else if(/Brightwork|alloy|silver|Chrome|Ruthenium/i.test(name)){
  m.roughness=/Chrome|Brightwork/.test(name)?.123:.193;m.metalness=.97
 }else if(/Tyre|Rubber|Vulcanised/i.test(name)){
  m.roughness=.81;m.metalness=0
 }else if(timber){
  m.roughness=.29;m.metalness=.012;m.clearcoat=.71;m.clearcoatRoughness=/Piano/.test(name)?.085:.134;
  if(name==='Cabin Veneer'){
   m.customProgramCacheKey=()=>'veneer-5';
   m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
     vec3 sampleWood=texture2D(map,vMapUv).rgb;
     vec3 fibre=texture2D(map,vMapUv*vec2(1.54,4.13)+vec2(.09,.65)).rgb;
     // Preserve longitudinal grain under an independent, much smoother coat.
     float grain=clamp(fibre.g*5.1,.18,1.95);
     diffuseColor.rgb*=pow(max(sampleWood,vec3(.0001)),vec3(1.26))*1.18*(.64+.64*grain);
    #endif`)
   }
  }
 }else if(/Cabin (Ambient|Display|Cluster|Legends|Light)|Diode|LED|Taillight|Headlight/.test(name)){
  if(name==='Cabin Ambient')m.emissiveIntensity=.59
 }else if(/Cabin|Hide|Claret|upholstery|leather|Oxblood|stitch|Nappa|velour/i.test(name)){
  if(!m.emissive?.getHex()){
   m.metalness=0;m.roughness=/Alcantara|Carpet|Belt|Cloth/.test(name)?.88:/Plastic|Charcoal|Switch/.test(name)?.54:.65;
   m.customProgramCacheKey=()=>'interior-5';
   m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     float altitude=cameraPosition.y-dot(vViewPosition,viewMatrix[1].xyz);
     float indirect=.14+.73*smoothstep(.26,1.22,altitude);
     reflectedLight.indirectDiffuse*=indirect;
     reflectedLight.indirectSpecular*=mix(.36,1.,indirect);`)
   }
  }
 }
 return m
}
const beams=new Map();
function footprint(){
 const n=192,img=document.createElement('canvas');img.width=img.height=n;
 const c=img.getContext('2d'),data=c.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const f=y/n,u=(x/n-.5)*2,a=Math.exp(-Math.pow(u/(.13+.67*f),2.0)*2)*Math.sin(f*Math.PI)**.88*(1-f)**1.03;
  data.data.set([226,226,255,Math.min(255,a*390)],4*(y*n+x))
 }
 c.putImageData(data,0,0);return new T.CanvasTexture(img)
}
export function nightLights(car){
 const L=car.userData.length,lamps=[],taillights=[],ambient=[],keys=[];
 car.traverse(o=>{
  if(!o.isMesh)return;
  if(o.material.name==="Cabin Ambient")ambient.push(o.material);
  if(/Cabin (Legends|Touch|Microtext Etching)/.test(o.material.name)&&o.material.emissive?.getHex())keys.push(o.material);
  if(/Daylight|DRL|Projection core|LED line|Diode|Headlight/i.test(o.material.name))lamps.push(o.material);
  else if(/Taillight|Tail signal/i.test(o.material.name))taillights.push(o.material)
 });
 if(!beams.size){
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,map:footprint()});
  const beam=new T.Mesh(new T.PlaneGeometry(3.6,5.5),mat);beam.rotation.x=Math.PI*.5;beam.material.side=T.DoubleSide;
  beams.set(0,beam)
 }
 const throwLight=new T.Group();
 for(const side of [-1,1]){
  const bar=beams.get(0).clone();bar.position.set(side*.77,.023,L*.5+2.56);bar.rotation.x=-Math.PI*.5;
  throwLight.add(bar)
 }
 car.add(throwLight);
 let old=-1;
 return (t,brake=0)=>{
  if(old!==t){
   for(const strip of ambient)strip.emissiveIntensity=.17+2.19*t;
   for(const key of keys)key.emissiveIntensity=.64+.93*t;
   for(const lamp of lamps){lamp.emissive.setHex(0xe2eaff);lamp.emissiveIntensity=.29+t*2.8}
   throwLight.visible=t>0;beams.get(0).material.opacity=t*.435;old=t
  }
  for(const lens of taillights)lens.emissiveIntensity=.059+t*.49+Math.min(1,brake*9)*2.1
 }
}
