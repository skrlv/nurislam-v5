import {boundStones} from './ranges.js';
import {district} from './district.js';
import { model as gltf } from './loader.js';
// The gate lies on Z=0. All distances are in metres. Positive Z points into the courtyard.
import {lightStudy} from './finishes.js';import * as T from './vendor/three.js';
const pi=Math.PI, clamp=T.MathUtils.clamp;
function dice(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296}
function paint(n,fn){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 fn(canvas.getContext('2d'),n);
 const map=new T.CanvasTexture(canvas);map.anisotropy=4;return map
}
function softField(ratio,spread,core=0){
 return paint(256,(c,n)=>{
 const im=c.createImageData(n,n);
 for(let i=0;i<n*n;i++){
  const x=Math.max(0,Math.abs(i%n/128-1)-ratio),y=Math.max(0,Math.abs(Math.floor(i/n)/128-1)-core);
  const v=Math.hypot(x/(1-ratio),y/(1-core));im.data[4*i+3]=255*(1-clamp(v,0,1))**spread;
 }c.putImageData(im,0,0)
 })
}
function shadow(group,map,x,z,w,l,opacity,h=.009,rot=0){
 const plate=new T.Mesh(new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({map,color:0x1a130d,transparent:true,depthWrite:false,opacity,toneMapped:false}));
 plate.rotation.order='YXZ';plate.rotation.x=-pi/2;plate.rotation.y=rot;
 plate.position.set(x,h,z);group.add(plate);return plate
}
const footprints=new Map();
let deep,vent,tire,warm;
export function foundation(body){
 deep??=softField(.48,1.85,.55);vent??=softField(.64,1,.73);tire??=softField(.05,2.5,.08);warm??=paint(128,(c,n)=>{const g=c.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'#ffdfb6');g.addColorStop(1,'#ffcf9500');c.fillStyle=g;c.fillRect(0,0,n,n)});
 const d=body.userData,L=d.length;
 const g=new T.Group();
 // Combine the six contact-softening layers in linear alpha per wheelbase.
 if(!footprints.has(body.name))footprints.set(body.name,paint(512,(ctx,n)=>{
  function patch(texture,x,z,w,h,a){
   ctx.globalAlpha=a;ctx.drawImage(texture.image,n*(.5+(x-w*.5)/3.73),n*(.5+(z-h*.5)/(L+1.73)),n*w/3.73,n*h/(L+1.73))
  }
  patch(deep,0,0,3.73,L+1.73,.63);patch(vent,0,0,2.51,L+.35,.8);
  for(const wh of d.wheels)patch(tire,wh.steer.position.x,wh.steer.position.z,.97,1.37,1)
 }));
 shadow(g,footprints.get(body.name),0,0,3.73,L+1.73,1,.014);
 const pool=shadow(g,warm,1.24,-.56,2.34,2.03,0,.018);pool.material.color.set(0xffffff);pool.material.blending=T.AdditiveBlending;
 g.userData.pool=pool;
 return g
}
function dapple(){
 const rand=dice(581);
 return paint(1024,(c,n)=>{
 c.fillStyle='#1d1713';c.strokeStyle=c.fillStyle;
 function stem(x,y,a,r,d) {
  const len=r*(.65+rand()*.41),x1=x+Math.cos(a)*len,y1=y+Math.sin(a)*len;
  if(d>1){
   c.beginPath();c.moveTo(x,y);c.lineWidth=d*d*.37;c.quadraticCurveTo((x+x1)*.5+rand()*19,(y+y1)*.5+rand()*13,x1,y1);c.stroke()
  }
  if(d<=2){
   for(let j=0;j<26;j++){
    const D=rand()*105,theta=rand()*2*pi;
    c.beginPath();c.ellipse(x1+Math.cos(theta)*D,y1+Math.sin(theta)*D*.77,5+rand()*9,14+rand()*17,theta+rand()*1.9,0,pi*2);c.fill()
   }
  }
  if(d>0)for(let j=0;j<2;j++)stem(x1,y1,a+(j?1:-1)*(.16+rand()*.84),len*.96,d-1)
 }
 stem(-85,1028,-.79,375,5);stem(150,1090,-.73,250,4);stem(-132,840,-1.23,297,4);
 c.globalCompositeOperation='destination-in';const g=c.createRadialGradient(192,862,40,192,862,810);g.addColorStop(0,'#fff');g.addColorStop(.72,'#ffffffd0');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,n,n);
 const d=document.createElement('canvas');d.width=d.height=256;d.getContext('2d').drawImage(c.canvas,0,0,256,256);
 c.globalCompositeOperation='source-over';c.clearRect(0,0,n,n);c.globalAlpha=.045;
 for(let i=0;i<35;i++)c.drawImage(d,rand()*12-6,rand()*12-6,n,n);
 c.globalAlpha=1;c.globalCompositeOperation="destination-in";for(const a of [[0,0,n,0],[0,0,0,n]]){const fade=c.createLinearGradient(...a);fade.addColorStop(0,"#fff0");fade.addColorStop(.19,"white");fade.addColorStop(.84,"white");fade.addColorStop(1,"#fff0");c.fillStyle=fade;c.fillRect(0,0,n,n)}
 })
}
async function stoneTextures(){
 const fetchImage=new T.TextureLoader();
 const out=await Promise.all(['wall','floor'].flatMap(key=>['color','normal'].map(async m=>{
  const t=await fetchImage.loadAsync('stone/'+key+'-'+m+'.jpg');
  t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;
  if(m==='color')t.colorSpace=T.SRGBColorSpace;
  return t
 })));
 const sets=await Promise.all(['mineral','relief','rough'].map(async k=>{
  const t=await fetchImage.loadAsync('stone/'+k+'.webp');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.flipY=false;
  if(k==='mineral')t.colorSpace=T.SRGBColorSpace;
  return t
 }));
 return out.concat(sets)
}
export async function derbent(scene,renderer,{simple=false,plain=false}={}){
 const r=dice(2952),stone=new T.Group(),ground=new T.Group();
 scene.background=new T.Color(0xf5efe6);
 scene.fog=new T.Fog(0xe3d7c3,32,82);
 const [[wallMap,wallNormal,tileMap,tileNormal,mineral,relief,weather],sky,model,plate]=await Promise.all([stoneTextures(),new T.HDRLoader().loadAsync('stone/urban_courtyard_02.hdr'),gltf('derbent'),new T.TextureLoader().loadAsync('stone/light.webp')]);
 const wall=new T.MeshStandardMaterial({map:wallMap,normalMap:wallNormal,roughnessMap:weather,normalScale:new T.Vector2(.72,.72),vertexColors:true,roughness:.96,color:0xecdac4,envMapIntensity:.045});
 const floor=new T.MeshStandardMaterial({roughness:.96,envMapIntensity:.22,roughnessMap:weather,map:tileMap,normalMap:tileNormal,normalScale:new T.Vector2(.356,.356),vertexColors:true,color:0xbeb8b0});
 lightStudy(wall,floor,plate);for(const tx of [tileMap,tileNormal,wallMap,wallNormal])tx.flipY=false;
 const base=new T.Mesh(new T.PlaneGeometry(160,160),new T.MeshStandardMaterial({color:0x938473,roughness:.96,envMapIntensity:.035}));
 base.renderOrder=80;base.rotation.x=-pi/2;base.position.y=-.021;base.receiveShadow=true;ground.add(base);
 model.scene.traverse(o=>{
  if(!o.isMesh)return;
  const slab=o.name==='Esplanade';
  o.material=slab?floor:wall;o.castShadow=!slab;o.receiveShadow=true
 });
 const pavement=model.scene.getObjectByName('Esplanade');
 const stairs=model.scene.getObjectByName('Stairs');stairs.position.x+=4.5;
 stairs.position.z-=6;
 const stoneRotation=pavement.rotation.y;
 for(const j of [-1,0,1])for(const k of [0,1,2]){
  if(!j&&!k)continue;
  const repeat=pavement.clone();
  repeat.position.set(j*37,0,k*28.795).applyAxisAngle(new T.Vector3(0,1,0),stoneRotation);
  repeat.position.y=-(k+Math.abs(j))*.005;
  model.scene.add(repeat)
 }
 stone.add(model.scene);
 scene.add(ground,stone);
 const wallShade=softField(.4,1,0),foot=softField(.4,3,.04);
 for(const s of [-1,1]){
  shadow(ground,wallShade,s*15.1,.06,49,3.1,.28);
  shadow(ground,foot,s*19.14,.138,49,1.11,.34,.013);
  shadow(ground,foot,s*3.26,.44,2.42,3.34,.43,.014)
 }
 const city=district({scene,stone,ground,wall,floor,shadow,softField,simple,mineral,relief});
 shadow(ground,foot,12.26,1.4,24,4,.28,.015,pi/2);
 const l=new T.HemisphereLight(0xc6d8ff,0xe6c7af,.76);
 const sun=new T.DirectionalLight(0xfff4ea,3.5);sun.position.set(-17,15,8.72);
 sun.castShadow=true;sun.target.position.set(-1,0,6.6);
 Object.assign(sun.shadow.camera,{left:-16,right:16,top:15,bottom:-15,near:.1,far:60});
 sun.shadow.mapSize.setScalar(simple?1024:1536);
 sun.shadow.bias=-.00016;sun.shadow.normalBias=.014;sun.shadow.radius=simple?1.28:1.81;
 scene.add(l,sun,sun.target);
 // Reflections capture this same arch and stone floor. Flags outside the lens
 // shape the long highlights that define the fenders and the roofline.
 const booth=new T.Group();
 function panel(x,y,z,w,h,rgb,rz=0){
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(...rgb),side:T.DoubleSide}));
  plate.position.set(x,y,z);plate.lookAt(-1,1,7);plate.rotateZ(rz);booth.add(plate)
 }
 const ivory=scene.background;
 scene.fog.near=36;sky.mapping=T.EquirectangularReflectionMapping;scene.background=sky;scene.backgroundIntensity=.85;
 scene.backgroundRotation.y=1.25;
 // The paving, buildings, olive tree and gate remain visible in the capture.
 panel(-7.5,5.7,3.4,13,.41,[3.8,3.9,4.1],-.05);
 panel(-5,6.2,-1,19,.6,[3.9,4.1,4.5],.23);
 panel(7,5,10,18,.62,[4,4.1,4.2],-.24);
 panel(8,2,7,11,.38,[.038,.035,.032],0);
 panel(5,4,15,22,.63,[3.1,3,2.9]);
 panel(-5,8,5,17,2.1,[.035,.038,.043],-.14);
 panel(-4,9,6,16,.91,[3.6,3.55,3.4],-.14);
 panel(-3.6,9.5,6,16,.12,[5,5,5],-.14);
 scene.add(booth);
 boundStones(T,scene);
 const pmrem=new T.PMREMGenerator(renderer);
 scene.environment=pmrem.fromScene(scene,0,.075,70,{position:new T.Vector3(-1,1.17,7.7),size:simple?128:256}).texture;
 scene.background=ivory;sky.dispose();pmrem.dispose();scene.remove(booth);booth.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
 const leaves=dapple();
 const tree=shadow(ground,leaves,-4.65,17.1,16,17,.24,.021,.6);
 const grove=shadow(ground,leaves,-10.9,6.8,11,12,.18,.022,1.8);
 for(const m of [wall]){m.envMap=scene.environment;m.envMapIntensity=m===wall?.265:.21;m.needsUpdate=true}
 const skyDome=new T.Mesh(new T.SphereGeometry(171,32,20),new T.ShaderMaterial({
    uniforms:{timeOfDay:{value:0}},side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:'varying vec3 ray;void main(){ray=normalize(position);gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}',
    fragmentShader:`varying vec3 ray;uniform float timeOfDay;
    void main(){
      vec3 direction=normalize(ray);
      float level=pow(max(0.,direction.y),.44);
      float glow=pow(max(dot(direction,normalize(vec3(-1.,.27,.24))),0.),6.);
      vec3 daylight=mix(vec3(.94,.85,.69),vec3(.222,.477,.755),level)+vec3(.46,.317,.21)*glow;
      vec3 evening=mix(vec3(.176,.18,.26),vec3(.006,.022,.085),level)+vec3(.184,.092,.059)*glow;
      gl_FragColor=vec4(mix(daylight,evening,timeOfDay),1.);
      #include <colorspace_fragment>
    }`
 }));
 skyDome.frustumCulled=false;skyDome.renderOrder=100;scene.add(skyDome);
 const warm=new T.Color(0xfff2df),cold=new T.Color(0x7094e4);
 const fill=new T.Color(0xd1e4ff),blue=new T.Color(0x658bc8);
 const haze=new T.Color(0xe3d7c3),dusk=new T.Color(0x353c5c);
 let old=-1;
 function hours(t){
  if(old===t)return;old=t;
  skyDome.material.uniforms.timeOfDay.value=t;
  sun.color.lerpColors(warm,cold,t);sun.intensity=4.86-4.34*t;
  l.color.lerpColors(fill,blue,t);l.intensity=1.06-.63*t;
  l.groundColor.set(0xe4d1b9).multiplyScalar(1-.72*t);
  scene.environmentIntensity=.847-.624*t;scene.fog.color.lerpColors(haze,dusk,t);
  wall.envMapIntensity=.26-.226*t;
  wall.color.set(0xf1e5d3);
  floor.color.set(0xb2aba3);
  wall.userData.daylight.value=floor.userData.daylight.value=t;
  tree.material.opacity=.072*(1-t);grove.material.opacity=.04*(1-t)
 }
 hours(0);
 return {tree,grove,sun,l,stone,floor,wall,ground,hours,city}
}
