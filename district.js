// Stone courtyards around the gate. Local +Z on each frontage points into the
// street. The openings, voussoirs, shutter recesses and tree cast real shadows.
import * as T from './vendor/three.js';
import {bays} from './traffic.js';
const {sin,cos,PI,max,min,sqrt}=Math,half=PI/2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const fade=(rgb,k)=>Array.isArray(rgb)?rgb.map(v=>k*v):[rgb*k,rgb*k,rgb*k];
const warm=(v)=>[v,v*.97,v*.914];

// One indexed batch per material and quarter. Per-face metric UVs and colour
// variation keep the relief, shadows and weathering independent of camera position.
class Course {
 constructor(random){
  this.r=random;this.pos=[];this.uv=[];this.indices=[];this.col=[];this.offset(0,0)
 }
 offset(x,z,a=0){this.x=x;this.z=z;this.c=cos(a);this.s=sin(a);return this}
 face(a,b,c,d,rgb,k=.44,ao=1){
  const i=this.pos.length/3,x=this.x,z=this.z,C=this.c,S=this.s;
  const u=this.r(),v=this.r(),e=fade(rgb,1);
  // Project onto the dominant tangent plane, including end grain and lintel soffits.
  const v1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v2=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
  const nx=Math.abs(v1[1]*v2[2]-v1[2]*v2[1]),ny=Math.abs(v1[2]*v2[0]-v1[0]*v2[2]),nz=Math.abs(v1[0]*v2[1]-v1[1]*v2[0]);
  const A=nx>ny&&nx>nz?2:0,B=ny>nx&&ny>nz?2:1;
  let j=0;
  for(const p of [a,b,c,d]){
   this.pos.push(x+C*p[0]+S*p[2],p[1],z+C*p[2]-S*p[0]);
   this.uv.push(u+k*p[A],v+k*p[B]);
   const m=j++<2?ao:1;
   this.col.push(e[0]*m,e[1]*m,e[2]*m)
  }
  this.indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 // Front course, including chamfered arrises and shaded returns to mortar.
 panel(x,y,z,w,h,d,col,b=0,back=false){
  const X=x-w*.5,Y=y-h*.5,U=x+w*.5,W=y+h*.5;
  const ring=(f,t)=>[[X+f,Y+f,t],[U-f,Y+f,t],[U-f,W-f,t],[X+f,W-f,t]];
  const p=ring(b,z),q=b?ring(0,z-b):p,s=ring(0,z-d);
  this.face(...p,col,.4,.9);
  for(let j=0;j<4;j++){
   const a=(j+1)%4;
   if(b)this.face(q[j],q[a],p[a],p[j],fade(col,j===0?.77:1));
   this.face(s[j],s[a],q[a],q[j],fade(col,j===0?.62:.9))
  }
  if(back)this.face(s[1],s[0],s[3],s[2],col)
 }
 solid(parent,name,m,cast=true){
  const g=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',this.pos,3],['uv',this.uv,2],['color',this.col,3]])g.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,m);
  mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true;
  parent.add(mesh);return mesh
 }
}

// The Blender mesh groups the old unlit tunnel with the roof parapet. Keep
// the entire skyline but open the blocked passage for the street beyond.
function openPassage(stone){
 const roof=stone.getObjectByName('Vault');
 if(!roof||roof.userData.passage)return;
 const g=roof.geometry,idx=g.index?.array,points=g.getAttribute('position');
 const count=idx?.length??points.count,keep=[];
 for(let i=0;i<count;i+=3){
  const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
  if(max(points.getZ(a),points.getZ(b),points.getZ(c))>-2.92)keep.push(a,b,c)
 }
 g.setIndex(keep);roof.userData.passage=true
}

// The directional light study used by the main gateway only covers its
// front face. Keep the return walls in metric texture space on all sides.
function quarterFinish(base,night,stone){
 const m=base.clone();
 m.customProgramCacheKey=()=>stone?'district-masonry':'district-lane';
 m.onBeforeCompile=s=>{
  s.uniforms.sundown=night;
  s.vertexShader='varying vec3 masonryPosition;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nmasonryPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 masonryPosition; uniform float sundown;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 pStone=masonryPosition;
    vec2 facet=vec2(dot(pStone,vec3(.19,.011,.138)),dot(pStone,vec3(-.108,.293,.146)));
    vec3 grain=texture2D(map,facet*.84).rgb;
    vec3 large=texture2D(map,facet*.235+vec2(.23,.76)).rgb;
    float erosion=clamp(.95 + (grain.r-.74)*.69 + (large.g-.62)*.82,.64,1.13);
    ${stone?`float tide=smoothstep(-.23,.91,pStone.y+.21*(erosion-.75));
    diffuseColor.rgb*=erosion*mix(vec3(.66,.623,.556),vec3(1.04,1.02,.987),tide);
    float smoke=smoothstep(-8.4,-3.15,pStone.z)*(1.-smoothstep(-2.92,-2.5,pStone.z));
    diffuseColor.rgb*=mix(.44,.98,1.-smoke);`:`
    float shade=smoothstep(-9.41,-5.01,pStone.z)*smoothstep(.45,2.83,-pStone.z);
    float baseShadow=smoothstep(1.24,1.85,abs(pStone.x));
    diffuseColor.rgb*=(.659+.49*erosion)*mix(1.,.53-baseShadow*.33,shade);`}
    `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec2 ext=pStone.xz;
      vec2 sCoord=abs(ext-vec2(-2.4,22.6))-vec2(17.6,22.56);
      vec2 stripe=vec2(pow(max(0.,sin(ext.y*1.13+1.5)),5.),pow(max(0.,cos(ext.x*1.39+1.95)),6.));
      float taper=dot(stripe,exp(-abs(sCoord)*.86))*exp(-.452*pStone.y);
      float doorLamp=exp(-.62*abs(ext.y+19.3))*exp(-.61*abs(abs(ext.x)-1.96)-.435*pStone.y);
      float tunnelGlow=exp(-.56*abs(ext.y+6.93))*exp(-1.16*abs(abs(ext.x)-1.796)-.35*pStone.y);
      totalEmissiveRadiance+=sundown*diffuseColor.rgb*vec3(1.49,.68,.214)*(taper*.76+doorLamp*1.19+tunnelGlow*.68);
    `)
 };
 return m
}

export function district({scene,stone,ground,wall,floor,shadow,softField,simple=false,mineral,relief}){
 let seed=40119;
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 const root=new T.Group();root.name='Magal';scene.add(root);
 const group=name=>{const g=new T.Group();g.name=name;root.add(g);return g};
 const passage=group('The gatehouse'),xWest=group('Kitchen gardens'),xEast=group('The lane'),zSouth=group('Caravanserai');
 const leaves=group('Courtyard olive');
 const light=new T.MeshStandardMaterial({color:0x6c583c,vertexColors:true,emissive:0xffaa58,emissiveIntensity:0,roughness:.4,metalness:.24});
 const sunset={value:0};
 const brick=quarterFinish(wall,sunset,true),cobbles=quarterFinish(floor,sunset,false);
 brick.map=mineral;brick.normalMap=relief;brick.normalScale.set(.91,.91);
 light.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.g*4.27;')
 };
 const joinery=new T.MeshStandardMaterial({map:mineral,normalMap:relief,normalScale:new T.Vector2(.16,.28),vertexColors:true,roughness:.73,envMapIntensity:.14});
 const earth=new T.MeshStandardMaterial({map:floor.map,normalMap:floor.normalMap,vertexColors:true,roughness:.96,envMapIntensity:.08});
 const wood=a=>[a*.21,a*.104,a*.047],iron=[.025,.021,.017],black=[.008,.007,.005];
 openPassage(stone);
 let a,b,c;
 const start=()=>{a=new Course(r);b=new Course(r);c=new Course(r)};
 const orient=(x,z,yaw=0)=>{for(const batch of [a,b,c])batch.offset(x,z,yaw)};
 function done(section){
  if(a.pos.length)a.solid(section,'Split limestone',brick);
  if(b.pos.length)b.solid(section,'Oak and iron',joinery);
  if(c.pos.length)c.solid(section,'Lantern glass',light,false)
 }
 // Recesses are built on a backward layer of stone. Each line is split
 // around the jambs, so shadows really fall inside the door or window.
 function courses(l,rgt,h,bottom=0,shade=1,thickness=1.12,z=0,rows=0){
  const bot=bottom,span=rgt-l;
  if(span<=.04||h<=.02)return;
  const n=rows||max(1,Math.round(h/(simple?.51:.449))),dh=h/n;
  a.panel((l+rgt)/2,h*.5+bot,z-.132,span,h,thickness,warm(.46*shade),0,true);
  for(let j=0;j<n;j++){
   let x=l;
   while(x<rgt-.003){
    const width=(j%2===0&&x===l?.46:.92)+r()*(simple?1.24:1.03);
    const w=width+.39>rgt-x?rgt-x:width;
    const aging=.975-.24*Math.exp(-(j*dh+bot)*1.7);
    const tint=.795+r()*.24;
    const level=tint*aging*shade;
    const q=[level,level*(.935+.112*r()),level*(.888+.173*r())];
    a.panel(x+w/2,bot+(j+.5)*dh,z+.018*r(),w-.013,dh-.011,.17,q,simple||r()<.18?0:.009+r()*.007);
    x+=w
   }
  }
 }
 function eaves(l,rgt,h,z=0,w=.26){
  const total=rgt-l;
  a.panel((l+rgt)/2,h-.084,z+.067,total,.14,w+.42,warm(.88),.018);
  const n=Math.ceil(total/1.44);
  for(let i=0;i<n;i++)a.panel(l+total*(i+.5)/n,h+.06,z+.133,total/n-.01,.14,1.42,warm(.94+r()*.12),.018,true)
 }
 function voussoir(x,y,z,rad,width,n=14){
  const pt=(t,k,v)=>[x+cos(t)*k,y+sin(t)*k,v];
  for(let i=0;i<n;i++){
   const f=(i+.02)*PI/n,t=(i+.98)*PI/n,d=z+r()*.018;
   const tint=warm(.75+r()*.27);
   const q=[pt(f,rad,d),pt(f,rad+width,d),pt(t,rad+width,d),pt(t,rad,d)];
   a.face(...q,tint);
   a.face(q[0],q[3],pt(t,rad,d-.395),pt(f,rad,d-.395),fade(tint,.64));
   a.face(q[2],q[1],pt(f,rad+width,d-.18),pt(t,rad+width,d-.18),tint)
  }
 }
 function opening(x,w=2.9,shoulder=2.27,z=0){
  const D=w/2,f=.31;
  b.panel(x,(D+shoulder)*.5,z-.167,w+.04,D+shoulder,.075,black);
  for(const side of [-1,1]){
   for(let j=0;j<6;j++){
    a.panel(x+side*(D+f/2),shoulder*(j+.5)/6,z+.115,f,shoulder/6-.008,.45,warm(.83+.19*r()),.013)
   }
   a.panel(x+side*(D+f/2),shoulder-.079,z+.174,.47,.149,.485,warm(.93),.017);
   a.panel(x+side*(D+f/2),.169,z+.195,.56,.338,.486,warm(.84),.022);
   a.panel(x+side*(D+f/2),.387,z+.158,.42,.091,.444,warm(.8),.009)
  }
  voussoir(x,shoulder,z+.11,D,f);
  voussoir(x,shoulder,z+.168,D+f,.075,16);
  for(let i=0;i<20;i++){
   const dx=(i-9.5)*w/20;
   const h=shoulder+sqrt(max(0,D*D-dx*dx));
   b.panel(x+dx,h*.5,z-.08,w/20-.005,h,.082,wood(.29+r()*.33),.008)
  }
  for(const s of [-1,1]){
   for(const level of [.35,shoulder*.74,shoulder+.18]) {
    b.panel(x+D*.5*s,level,z-.036,D-.062,.091,.045,iron,.006);
    if(!simple)for(let k=0;k<6;k++)b.panel(x+D*(.096+.152*k)*s,level,z-.016,.024,.024,.031,wood(.68))
   }
   b.panel(x+.157*s,1.286,z-.028,.155,.221,.067,iron,.008);
   b.panel(x+.157*s,1.293,z+.027,.059,.062,.077,wood(1.1),.018)
  }
  // Stone shoulders step around the upper part of the timber arch.
  const count=10;
  for(let j=0;j<count;j++){
   const y=D*j/count,Y=D*(j+1)/count;
   const l=sqrt(max(0,D*D-y*y)),t=sqrt(max(0,D*D-Y*Y));
   for(const side of [-1,1]){
    const lo=x+side*D;
    const face=[[x+side*l,y+shoulder,z],[lo,y+shoulder,z],[lo,Y+shoulder,z],[x+side*t,Y+shoulder,z]];
    a.face(...(side===1?face:face.reverse()),warm(.79+r()*.2))
   }
  }
 }
 function windowBay(x,y,w=1.01,h=1.57,z=0){
  const half=w/2;
  a.panel(x,y,z+.11,w+.33,h+.31,.17,warm(.78),.02);
  a.panel(x,y+h*.5+.135,z+.163,w+.46,.131,.22,warm(.98),.01);
  a.panel(x,y-h*.5-.105,z+.233,w+.42,.143,.34,warm(.93),.012);
  b.panel(x,y,z+.117,w,h,.081,black);
  for(let i=0;i<3;i++)b.panel(x+half*(i-1),y,z+.174,.066,h+.02,.08,wood(.47));
  for(let i=0;i<4;i++)b.panel(x,y+(i-1.5)*(h-.045)/3,z+.176,w,.045,.087,wood(.61));
  const lit=.085+.91*(.5+.5*sin(53.22*x+34*y));
  c.panel(x,y,z+.131,w-.075,h-.075,.023,[.16*lit,.173*lit,.213*lit]);
  // Clipped sills, iron stays and an alternating set of narrow balconies.
  if(!simple&&y>4.8&&sin(x*3.87)>.14){
   const floor=y-h*.5-.07;
   a.panel(x,floor,z+.591,w+.53,.107,.646,warm(.77),.014,true);
   b.panel(x,floor+.686,z+.584,w+.47,.036,.041,iron);
   b.panel(x,floor+.203,z+.582,w+.45,.031,.032,iron);
   for(let j=0;j<11;j++)b.panel(x+(w+.37)*(j/10-.5),floor+.367,z+.57,.02,.592,.024,iron);
   for(const side of [-1,1]){
    b.panel(x+side*(w+.395)*.5,floor+.387,z+.58,.041,.703,.043,iron);
    b.panel(x+side*(w+.395)*.5,floor+.686,z+.566,.032,.036,.55,iron);
    a.panel(x+side*w*.429,floor-.145,z+.44,.17,.26,.46,warm(.78),.023)
   }
  }
  if(r()>.55)for(const k of [-1,1]){
   b.panel(x+(.124+w*.72)*k,y,z+.166,w*.44,h+.033,.074,wood(.61),.011);
   if(!simple)for(let n=1;n<10;n++){
    const xx=x+(.124+w*.72)*k,yy=y+h*(n/10-.5);
    b.face([xx-w*.19,yy-.035,z+.187],[xx+w*.19,yy-.035,z+.187],[xx+w*.19,yy+.013,z+.169],[xx-w*.19,yy+.013,z+.169],wood(.38))
   }
   for(const j of [-1,1])b.panel(x+(.124+w*.72)*k,y+j*h*.34,z+.19,w*.43,.06,.06,wood(.44))
  }
 }
 function porch(x,w,H,y=.79){
  const n=Math.max(3,Math.round(w/.235));
  a.panel(x,y+H/2,.063,w+.46,H+.44,.22,warm(.71),.018);
  b.panel(x,y+H/2,.072,w,H,.14,black);
  for(let j=0;j<n;j++)b.panel(x-w/2+(j+.5)*w/n,y+H/2,.149,w/n-.009,H-.012,.081,wood(.4+r()*.35),.008);
  for(const k of [-1,1]){
   b.panel(x+k*.091,y+H*.449,.192,.09,.165,.054,iron,.009);
   b.panel(x+k*.091,y+H*.453,.243,.029,.101,.057,wood(.68),.008);
   for(const t of [.245,H-.263])b.panel(x+k*(w*.5-.164),y+t,.208,.319,.052,.038,iron)
  }
  for(const t of [.21,H-.21])b.panel(x,y+t,.174,w,.074,.041,wood(.4));
  a.panel(x,y+H+.21,.293,w+.57,.15,.48,warm(.97),.012);
  const count=Math.round(y/.156);
  for(let j=0;j<count;j++)a.panel(x,y*(j+.5)/count,.41+(count-1-j)*.34,w+.71,y/count,.62+(count-1-j)*.34,warm(.78+r()*.18),.014,true)
 }
 function home(left,right,h,gate=false,landing=0){
  const dx=right-left,x=left+dx*.5;
  const crown=4;
  if(gate){
   courses(left,x-1.4,crown);
   courses(x+1.4,right,crown);
   courses(x-1.4,x+1.4,.47,3.53);
   opening(x,2.8,2.13)
  }else{
   courses(left,right,crown);
   porch(x-dx*.16,1.42,2.35,landing||.62);
   windowBay(x+dx*.246,landing?2.601:2.05,1.04,1.54)
  }
  if(h>crown+.3){
   courses(left,right,h-crown,crown,.91);
   const n=Math.max(2,Math.round(dx/2.8));
   for(let i=0;i<n;i++)windowBay(left+dx*(i+.5)/n,crown+(h-crown)*.45,.94,1.46);
   a.panel(x,crown,.089,dx,.118,.297,warm(.94),.012);
   if(!simple)for(let i=0;i<dx*1.8;i++)b.panel(left+.24+i*.555,h-.316,.32,.128,.115,.691,wood(.65),.008)
  }
  eaves(left,right,h);
  a.panel(x,h+.327,-.134,dx,.459,.49,warm(.82),.012,true);
  eaves(left,right,h+.552,-.14)
 }
 // Gatehouse: physical springing courses and a pitched barrel extending
 // backwards from the first visible reveal to the brighter, narrower lane.
 start();
 const vaultLength=4.93,depth=-3.11,end=depth-vaultLength;
 for(const side of [-1,1]){
  orient(side*1.817,depth-vaultLength*.5,-side*half);
  courses(-vaultLength/2,vaultLength/2,1.95,0,.68,.895,0,6);
  a.panel(0,1.878,.092,vaultLength,.089,.311,warm(.69),.013)
 }
 orient(0,0);
 const spring=1.91,R=2.29,theta=Math.acos(.51/R);
 for(const side of [-1,1]){
  function pt(f,z,r=R){return [side*(cos(theta*f)*r-.51),spring+sin(theta*f)*r,z]}
  for(let i=0;i<13;i++){
   for(let j=0;j<7;j++){
    const u=(i+.005)/13,v=(i+.995)/13,K=R+r()*.008;
    const z=depth-vaultLength*(j+.008)/7,Z=depth-vaultLength*(j+.992)/7;
    let q=[pt(u,z,K),pt(u,Z,K),pt(v,Z,K),pt(v,z,K)];
    if(side>0)q.reverse();
    a.face(...q,warm(.55+r()*.147));
    if(j===6){
     const edge=[pt(u,Z),pt(u,Z,R+.345),pt(v,Z,R+.345),pt(v,Z)];
     a.face(...(side>0?edge.reverse():edge),warm(.77))
    }
   }
  }
 }
 a.panel(0,4.6,-5.475,5.45,.84,5.02,warm(.75),.012,true);
 // A strip of stone setts is visible through the tunnel at eye level.
 const paving=new Course(r);
 for(let j=0;j<48;j++){
  const z=-1.62-j*.365;
  let x=-2.68-r()*.29;
  while(x<2.71){
   const w=.338+r()*.375,y=.009+r()*.005,m=.945-.194*Math.exp(-((z+4)**2)*.16);
   const col=warm(m*(.86+r()*.211));
   const x0=x,x1=x+w-.005,z0=z-.18,z1=z+.18;
   paving.face([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],col,.62,.966);
   if(j<24){
    paving.face([x0,.006,z1+.005],[x1,.006,z1+.005],[x1,y,z1],[x0,y,z1],fade(col,.48));
    paving.face([x1,.006,z1],[x1+.005,.006,z0],[x1,y,z0],[x1,y,z1],fade(col,.48))
   }
   x+=w
  }
 }
 paving.solid(passage,'Street setts',cobbles,false);
 for(const s of [-1,1]){
  orient(s*3.05,-14,-s*half);home(-6,6,6.83+.61*r());
  orient(s*10.6,-9.35);home(-7.83,7.83,6.31+.99*r(),s<0)
 }
 orient(0,-19.52);home(-7,7,7.83,true);
 done(passage);
 // Afternoon contact at the crown is gradual. Do not fill the tunnel black.
 shadow(passage,softField(.71,1.85,.43),0,-3.264,4.76,11.56,.247,.027);
 // Long courtyard elevations and a perpendicular street. The chamfered
 // cornices, recesses and cut steps are visible even on low orbit shots.
 start();
 orient(-20,20,half);
 courses(-25.5,-13.71,5.19);eaves(-25.5,-13.71,5.19);
 home(-13.71,-1.91,7.21,true);
 home(-1.91,8.42,6.76);
 courses(8.42,21,4.98);eaves(8.42,21,4.98);
 for(let j=0;j<4;j++){
  const x=9.94+2.87*j;
  a.panel(x,1.24,.122,.588,2.48,.39,warm(.89),.025);
  a.panel(x,2.547,.164,.751,.153,.473,warm(.913),.022);
  a.panel(x,3.353,.021,.277,.756,.114,warm(.28),.017)
 }
 orient(-24,17,half);home(-9,22,8.77);
 done(xWest);
 start();
 orient(15.124,20,-half);
 home(-21.57,-10.6,7.41,false,1.38);
 courses(-10.6,-5.6,5.46);eaves(-10.6,-5.6,5.46);
 home(-.92,8.81,6.83,true);
 home(8.81,19.38,7.43);
 home(19.38,25.62,7.15,true);
 orient(21.45,14.42);home(-6.13,7.07,6.38);
 orient(21.45,19.064,PI);home(-6.81,6.11,6.97);
 orient(15.115,20,-half);
 for(const [x,h] of [[-6.15,6.93],[-.35,7.51]]){
  courses(x-.632,x+.56,h,0,.94,.316);
  eaves(x-.632,x+.56,h,.03);
  a.panel(x,.148,.24,1.39,.297,.684,warm(.73),.018);
  a.panel(x,4.022,.147,1.29,.186,.439,warm(.937),.016)
 }
 orient(27.412,16.66,-half);home(-4.25,4.25,6.18,true);
 done(xEast);
 start();
 orient(-2.4,45.212,PI);
 home(-18.72,-8.88,7.56);
 home(-8.88,1.55,6.84,true);
 courses(1.55,10.89,5.18);eaves(1.55,10.89,5.18);
 for(let k=0;k<3;k++){
  const x=3.17+2.98*k;
  a.panel(x,1.72,.144,1.712,2.62,.34,warm(.82),.019);
  a.panel(x,1.62,.155,1.11,2.19,.166,warm(.39),.019);
  voussoir(x,2.39,.21,.565,.128,10)
 }
 home(10.89,18.93,7.45);
 orient(-6.95,49.5,PI);home(-6.2,5.9,7.83);
 orient(-2.4,45.212,PI);
 done(zSouth);
 const lower=softField(.73,2.24,.058);
 shadow(xWest,lower,-19.94,21.5,56,4.44,.36,.019,half);
 shadow(xEast,lower,15.14,21.5,56,4.44,.36,.019,half);
 shadow(zSouth,lower,-2.4,45.13,48,3.63,.28,.02);
 growOlive(leaves,r,simple,earth,wall,shadow,softField);
 // Additional bays are instanced only if the editable fleet actually grows
 // beyond this court. Keep the original gate and ground origin fixed.
 let extended=0,long=0,count=-1,tall=false;
 const wings=[];
 function annex(n,portrait){
  if(n===count&&tall===portrait)return;
  count=n;tall=portrait;
  for(const o of wings){root.remove(o);if(o.userData.wing==='north')o.geometry.dispose()}
  wings.length=0;
  const positions=n>12?bays(n,portrait):[];
  const edgeWest=min(-10,...positions.map(v=>v[0]));
  const edgeSouth=max(32,...positions.map(v=>v[1]));
  extended=max(0,-edgeWest-11.3);long=max(0,edgeSouth-37);
  xWest.position.x=-extended;
  leaves.position.x=-16.85-extended;
  zSouth.position.z=long;
  if(!extended&&!long)return;
  const copy=(src,x,z,kind)=>{
   const o=src.clone();
   // Share immutable buffers and materials, including the night uniforms.
   o.position.set(x,0,z);
   o.userData.wing=kind;
   root.add(o);wings.push(o);
  };
  for(let z=41.3;z<long+41.2;z+=41.3){
   copy(xWest,-extended,z,'west');copy(xEast,0,z,'east')
  }
  for(let x=-37.25;x>-extended-37.18;x-=37.25)copy(zSouth,x,long,'south');
  if(extended>5){
   const north=new Course(r);
   north.offset(-26.5,0);
   for(let j=0;j<14;j++){
    let x=.4;
    while(x>5-extended){
     const w=.84+r()*.83;
     north.panel(x-w/2,.22+j*.45,r()*.018,w-.01,.439,1.1,warm(.81+r()*.19));
     x-=w
    }
   }
   const extra=north.solid(root,'Continuation',brick);
   extra.userData.wing='north';wings.push(extra)
  }
  const tile=stone.getObjectByName('Esplanade');
  if(tile&&long>27){
   const next=tile.clone();next.position.set(0,-.007,99.86);
   next.userData.wing='floor';root.add(next);wings.push(next)
  }
 }
 const gate=stone.getObjectByName('Citadel');
 return {root,update(camera,focus,night=0,fleet=3){
  const p=camera.position;
  annex(fleet,camera.aspect<1);
  // Ignore only near elevations that would pass between the subject
  // and the lens. The opposing façades always stay in place.
  passage.visible=(gate?.visible!==false)&&p.z>-1.2;
  xWest.visible=p.x>-17.5-extended;
  xEast.visible=p.x<12.01;
  zSouth.visible=p.z<43+long;
  for(const o of wings){
   const k=o.userData.wing;
   o.visible=k==='west'?xWest.visible:k==='east'?xEast.visible:k==='south'?zSouth.visible:k==='north'?passage.visible:true
  }
  leaves.visible=Math.abs(focus.x-leaves.position.x)<1.3||p.x>leaves.position.x+5.2||Math.abs(p.z-7.42)>6.42||p.y>10;
  sunset.value=night;
  for(const [mat,original] of [[brick,wall],[cobbles,floor]]){
   if(mat.envMap!==original.envMap){mat.envMap=original.envMap;mat.needsUpdate=true}
   mat.envMapIntensity=original.envMapIntensity;
   mat.color.copy(original.color)
  }
  light.emissiveIntensity=1.18*night;
 }}
}
// One old, multi-stemmed olive. Each continuous branch is a fluted taper
// following its own knots. Spurs carry pairs of silver-green lanceolate leaves.
// Branches and foliage are separate shadow casters, not a flat canopy.
function growOlive(group,r,simple,earth,wall,shadow,softField){
 group.position.set(-16.85,0,7.42);
 earth.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 relief=texture2D(map,vec2(vMapUv.x*1.77,vMapUv.y*.77)).rgb;
    float flecks=texture2D(map,vec2(vMapUv.x*.614,vMapUv.y*.69)).g;
    float furrow=pow(.5+.5*sin(vMapUv.x*13.+relief.r*59.+flecks*53.),6.);
    diffuseColor.rgb*=clamp(.92+(relief.r-.796)*4.4-furrow*.37,.18,1.37);`)
 };
 const root=new Course(r),bark=new Course(r),crown=new Course(r);
 const lump=()=>r()-.5;
 const pos=(batch,p,u,v,color)=>{
  batch.pos.push(p.x,p.y,p.z);batch.uv.push(u,v);batch.col.push(...color)
 };
 const up=V(0,1,0),north=V(0,0,1);
 const polar=(a,d,h)=>V(d*cos(a),h,d*sin(a));
 function stem(points,widths,n=6){
  let U,twist=r()*6.28,dist=0;
  const j0=bark.pos.length/3;
  for(let j=0;j<points.length;j++){
   const p=points[j],rad=widths[j];
   const dir=(points[min(j+1,points.length-1)]).clone().sub(points[max(0,j-1)]).normalize();
   if(!U)U=dir.clone().cross(Math.abs(dir.y)>.91?north:up).normalize();
   const W=dir.clone().cross(U).normalize();U=W.clone().cross(dir).normalize();
   twist+=.123;
   if(j)dist+=p.distanceTo(points[j-1]);
   for(let i=0;i<=n;i++){
    const phi=2*PI*i/n+twist;
    const shape=sin(5*phi+twist)*.093+sin(3*phi-twist)*.11;
    const d=rad*(1+shape+lump()*.083);
    const a=U.clone().multiplyScalar(cos(phi)*d).addScaledVector(W,sin(phi)*d).add(p);
    const q=(.797+shape*1.52+lump()*.34)*min(1,p.y+.32);
    pos(bark,a,(n>9?6.91:2.37)*i/n,dist*.95,[.145*q,.116*q,.081*q]);
    if(i>=n||j===0)continue;
    const t=j0+j*(n+1)+i;
    bark.indices.push(t-n-1,t-n,t,t,t-n,t+1)
   }
  }
 }
 // A narrow, broken stone rim anchors the roots in the paving.
 const steps=18;
 for(let i=0;i<steps;i++){
  const t=i*2*PI/steps;
  root.offset(1.03*sin(t),1.03*cos(t),t);
  root.panel(0,.083,0,.365,.16,.213,warm(.65+r()*.266),.063*r(),true);
  bark.face([0,.074,0],[0,.074,0],[.963*sin(t),.074,.963*cos(t)],[.963*sin(t+2*PI/steps),.074,.963*cos(t+2*PI/steps)],[.124,.101,.079])
 }
 root.solid(group,'Dressed stone tree pit',wall);
 const shadowMap=softField(.04,2,.03);
 shadow(group,shadowMap,0,0,5.22,5.17,.57,.019);
 for(let i=0;i<12;i++){
  const a=i*PI/6;
  stem([polar(a,.08,.81),polar(a+.15,.36,.342),polar(a,.68,.101),polar(a+.084,.92,.065)],[.21,.148,.081,.029],6)
 }
 stem([V(0,0,0),V(.057,.49,.018),V(.192,.95,-.099),V(.167,1.32,-.083),V(.019,1.91,.091),V(-.16,2.28,.186),V(-.11,2.66,.32),V(.059,2.894,.474)],[.61,.47,.39,.366,.397,.376,.3,.17],simple?11:21);
 const mass=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide,shadowSide:T.DoubleSide,envMapIntensity:.2});
 function cluster(p,yaw){
  const verdure=.77+r()*.39;
  const shoots=simple?4:7;
  for(let j=0;j<shoots;j++){
   const theta=yaw+j*2.4;
   const shoot=polar(theta,.38+.36*r(),lump()*.837);
   const q=p.clone().add(shoot);
   // The tiny outer twigs taper to a point and carry alternating leaves.
   const stemSide=polar(theta+half,.005,0),stemId=bark.pos.length/3;
   for(const d of [p.clone().sub(stemSide),p.clone().add(stemSide),q])pos(bark,d,.5,.5,[.156,.132,.06]);
   bark.indices.push(stemId,stemId+1,stemId+2);
   for(let k=1;k<=7;k++){
    const O=p.clone().lerp(q,k/7);
    const t=theta+(k%2?.91:-.91)+lump()*.53;
    const axis=polar(t,(simple?.188:.136)+r()*.107,.157*lump()+.03);
    const width=polar(t+half,(simple?.051:.036)+r()*.029,.052*lump());
    const base=crown.pos.length/3;
    const tone=verdure*(.675+r()*.632+shoot.y*.86)*(p.y<5?.71:1);
    const C=[.151*tone,.183*tone,.082*tone],d=fade(C,.68);
    pos(crown,O,0,.5,d);
    const M=O.clone().addScaledVector(axis,.81);
    pos(crown,M.clone().add(width),.5,1,C);
    pos(crown,O.clone().addScaledVector(axis,1.86),1,.5,fade(C,1.08));
    pos(crown,M.clone().sub(width),.5,0,C);
    crown.indices.push(base,base+1,base+2,base+2,base+3,base)
   }
  }
 }
 function limb(p,yaw,span,lift,radius,level){
  const bend=lump()*.72;
  const q=p.clone().add(polar(yaw+bend*.17,span*.35,lift*(.57+lump()*.49)));
  const t=p.clone().add(polar(yaw+bend,span,lift));
  stem([p,q,t],[radius,radius*.721,radius*.494],level>1?8:4);
  if(level===0){
   cluster(t,yaw);
   return
  }
  const count=level===3?3:level===2?3:4;
  for(let i=0;i<count;i++){
   const A=yaw+(i-count/2+.5)*(.85+.37*r())+.45*lump(),h=lift*.58+lump()*.95;
   const y=max(.13,h+max(0,4.7-t.y)*.54);
   const Q=t.clone().lerp(q,i===1?0:r()*.37);
   limb(Q,A,span*(.51+.32*r())+.126,y,radius*(.439+r()*.14),level-1)
  }
 }
 const forks=[
  [V(.13,1.61,-.034),-.561,1.896,1.92,.243],
  [V(-.037,2.04,.22),-1.939,1.91,2.46,.211],
  [V(-.064,2.24,.255),2.938,1.74,2.26,.198],
  [V(.07,2.57,.349),1.36,2.03,2.07,.154],
  [V(.084,2.64,.41),.359,1.41,2.474,.189],
  [V(.042,2.716,.408),-.72,.34,2.912,.151],
  [V(-.005,2.794,.479),2.36,.69,3.135,.123]
 ];
 for(const [p,yaw,span,lift,width] of forks)limb(p,yaw,span,lift,width,3);
 bark.solid(group,'Twisted trunk and roots',earth);
 const sprays=crown.solid(group,'Olive leaves',mass);sprays.castShadow=true;
}

