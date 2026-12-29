// Layout is expressed in metres in the local coordinate frame of the arch.
// x is transverse, z is distance from the gate and a is heading in radians.
export function bays(n,mobile){
 if(n===1)return [mobile?[-.34,12.91,-.265]:[-1.6,11.54,-.084]];
 if(n<=3){
  const small=mobile?[[-.075,11.88,-.41],[-3.05,6.13,-.25],[.28,3.89,-.12]]:[[-1.4,9.98,-.035],[-5.02,4.48,-.07],[-.23,3.71,.03]];
  return n===2?[small[0],small[2]]:small.slice(0,n)
 }
 if(n<=9){
  const field=mobile?[[.01,32.78,-.23],[-2.36,26.3,-.13],[1.42,24.44,-.1],[-2.55,19.7,-.087],[1.58,17.8,-.14],[-2.51,13,-.13],[1.51,11.25,-.09],[-2.55,6.53,-.13],[.82,4.37,.026]]:
   [[-2.6,24.75,-.24],[-6.22,20.65,-.233],[.77,21.34,-.15],[-9.36,15.52,-.207],[4.4,17.28,-.043],[-2.43,17.23,-.188],[-5.84,12.89,-.19],[.81,13.27,-.12],[-1.26,7.22,-.123]];
  if(n>6)return field.slice(0,n)
  return (mobile?field.slice(1):[field[0],field[1],field[2],field[5],field[6],field[7]]).slice(0,n)
 }
 if(n<=12){
  const extra=mobile?[[-.56,46.8,-.136],[-2.2,40,-.136],[2.25,39,-.135]]:[[-3.27,32.5,-.167],[-6.91,28.7,-.188],[1.16,28.6,-.16]];
  return [...extra.slice(12-n),...bays(9,mobile)]
 }
 const cols=Math.ceil(Math.sqrt(n)*(mobile?.74:1.65)),rows=Math.ceil(n/cols);
 return Array.from({length:n},(_,i)=>{
  const row=Math.floor(i/cols),c=i%cols;
  return [Math.min(5.7,1.6*(cols-1))-(cols-1-c)*3.2,6.1+(rows-row-1)*6.93+1.29*(c%3),-.051]
 })
}
export const clamp=(n,l=0,h=1)=>Math.min(h,Math.max(l,n));
export const ease=t=>t*t*(3-2*t);
export const mix=(a,b,t)=>a+(b-a)*t;
const d2r=Math.PI/180;
export function overview(n,aspect,slots=bays(n,aspect<1)){
 const tall=aspect<1;
 // width, x, z, azimuth, elevation, centre height, vertical FOV, lens offset.
 if(!n||n===2||n===3){
  if(tall)return [Math.max(9.35,17.4*aspect),-.63,8.7,13.5,40,.5,17,-.028*clamp((aspect-.5)*4)];
  return [Math.max(16.4,Math.min(18.06,16.4+(aspect-1)*3.8),10.87*aspect),-1.28,6.25,43,32,.54,17,0]
 }
 if(n===1)return tall?[Math.max(7,12*aspect),-.34,12.9,24,28,.62,22,-.05]:[Math.max(8.65,5.72*aspect),-1.65,11.55,44,22,.65,22,-.025];
 const A=(tall?12:53),B=tall?51:45,a=A*d2r,b=B*d2r;
 let xmin=1e3,xmax=-1e3,ymin=1e3,ymax=-1e3;
 for(const [x,z] of slots){
  const u=x*Math.cos(a)-z*Math.sin(a),v=(x*Math.sin(a)+z*Math.cos(a))*Math.sin(b);
  xmin=Math.min(xmin,u);xmax=Math.max(xmax,u);ymin=Math.min(ymin,v);ymax=Math.max(ymax,v)
 }
 const w=Math.max((xmax-xmin+6.33)/(tall?.931:.88),(ymax-ymin+5.15)*aspect/(tall?.623:.76));
 const u=(xmin+xmax)*.5,v=((ymin+ymax)*.5)/Math.sin(b);
 return [w,u*Math.cos(a)+v*Math.sin(a),v*Math.cos(a)-u*Math.sin(a),A,B,.8,15,tall?-.052:-.057]
}
export function roster(cars){
 const a=Object.entries(cars).flatMap(([type,count])=>Array(count).fill(type));
 if(a.length===3&&cars.maybach===2&&cars.rolls===1)return ['rolls','maybach','maybach'];
 if(a.length>=4&&a.includes('maybach')&&a.indexOf('maybach')>1)a.splice(1,0,...a.splice(a.indexOf('maybach'),1));
 return a
}
// Sample a cubic centre line by *distance*, avoiding accelerations at the knots.
// The same odometer advances all wheels. Steering is derived from curvature.
export function road(start,end,fromGate=false){
 const [x,z,angle]=start,[tx,tz,heading]=end;
 if(tz<z&&!fromGate){const path=road(end,start);return {reverse:true,d:path.d,sample:f=>path.sample(1-f)}}
 const length=Math.hypot(tx-x,tz-z),h=Math.min(length*.41,7);
 const p=[x+Math.sin(angle)*h,z+Math.cos(angle)*h],q=[tx-Math.sin(heading)*h,tz-Math.cos(heading)*h];
 const points=[start];let d=0,indices=[0];
 for(let i=1;i<=96;i++){
  const t=i/96,u=1-t;
  let X=x*u**3+3*p[0]*u*u*t+3*q[0]*u*t*t+tx*t**3,Z=z*u**3+3*p[1]*u*u*t+3*q[1]*u*t*t+tz*t**3;
  if(fromGate){
   // Run straight inside the tunnel. The outside lanes fan out beyond its reveal.
   const cut=Math.min(1.59,tz*.19),f=clamp((Z-cut)/(tz-cut));
   X=tx*ease(f)+Math.tan(heading)*(tz-cut)*f*f*(f-1)
  }
  const last=points.at(-1);d+=Math.hypot(last[0]-X,last[1]-Z);
  points.push([X,Z,Math.atan2(X-last[0],Z-last[1])]);indices.push(d)
 }
 points.at(-1)[2]=heading;
 function sample(t){
  if(t<=0)return start;if(t>=1)return end;
  const x=t*d,k=indices.findIndex(v=>v>=x),u=(x-indices[k-1])/(indices[k]-indices[k-1]||1);
  return points[k-1].map((v,j)=>mix(v,points[k][j],u))
 }
 return {d,sample}
}
