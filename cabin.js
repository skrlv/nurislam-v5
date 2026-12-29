// Local passenger-side camera. The Ghost has coach doors, Mercedes
// sedans swing away from the B pillar and V-Class doors slide rearward.
export function approach(type){
 return type==='rolls'?41:type==='vclass'?59:126
}
// Offset from the sill, fore/aft position, azimuth, width, eye level,
// elevation. The narrower views bias the frame towards the rear bolster.
const rowViews={
 rolls:  [.43,-.77,70,2.16,.841,11],
 maybach:[.44,-.753,89,1.67,.857,13],
 w221:   [.45,-.735,91,1.68,.838,12],
 w222:   [.45,-.72,90,1.64,.834,13],
 w223:   [.45,-.714,89,1.62,.844,12],
 vclass: [.42,-.58,60,1.82,.982,17]
};
export function cabinFrame(type,[x,z,h],aspect,profile=false){
 const tall=aspect<1;
 const [lateral,fore,yaw,width,center,tilt]=profile?[.43,.3,104,2.16,.846,9]:rowViews[type];
 const xx=x+Math.cos(h)*lateral+Math.sin(h)*fore;
 const zz=z+Math.cos(h)*fore-Math.sin(h)*lateral;
 return [tall?width*.62:Math.max(width,aspect*width/1.6),xx,zz,yaw+h*180/Math.PI,tilt,center,tall?55:41,tall?-.036:0]
}
// Eyes have fixed world positions during a free look. The angular limits
// stop the view before the head restraint directly behind the visitor.
export const eyes={
 rolls:[[.414,1.112,.165],[.163,.921,.832],[.703,1.042,-.442],[.16,.815,-.942]],
 maybach:[[.405,1.103,.215],[.142,.882,.908],[.666,1.052,-.415],[.035,.704,-.973]],
 w221:[[.402,1.105,.215],[.16,.865,.89],[.683,1.036,-.48],[.079,.756,-.936]],
 w222:[[.405,1.105,.215],[.165,.894,.908],[.694,1.043,-.434],[.09,.751,-.894]],
 w223:[[.405,1.113,.215],[.145,.909,.871],[.687,1.02,-.458],[.094,.748,-.838]],
 vclass:[[.397,1.267,.624],[.13,1.053,1.222],[.686,1.156,-.135],[.035,.841,-.534]]
};
export function passenger(type,[x,z,h],aspect,position){
 const narrow=aspect<1,driver=position==='wheel';
 const row=position==='row',van=type==='vclass';
 const list=eyes[type],eye=row?[.91,van?1.29:1.094,van?-.32:list[2][2]-.11]:list[driver?0:2],to=row?[-.21,van?.922:.838,van?-.53:list[3][2]+.15]:list[driver?1:3];
 const X=narrow&&driver?.35:to[0],Y=to[1],Z=to[2];
 const dx=eye[0]-X,dy=eye[1]-Y,dz=eye[2]-Z;
 const yaw=Math.atan2(dx,dz)+h,el=Math.atan2(dy,Math.hypot(dx,dz)),d=Math.hypot(dx,dy,dz);
 const fov=row?(narrow?82:Math.max(54,Math.min(78,96/aspect))):driver?(narrow?Math.min(98,66/aspect):Math.min(76,Math.max(55,109/aspect))):(narrow?79:Math.min(67,90/aspect));
 return [d*2*aspect*Math.tan(fov*Math.PI/360),x+Math.cos(h)*X+Math.sin(h)*Z,z+Math.cos(h)*Z-Math.sin(h)*X,yaw*180/Math.PI,el*180/Math.PI,Y,fov,narrow?-.03:.025]
}
export function exterior(type,pose,aspect,turn,door){
 const [x,z,a]=pose,van=type==='vclass',tall=aspect<1;
 const length={rolls:5.44,maybach:5.47,w221:5.21,w222:5.25,w223:5.29,vclass:5.14}[type];
 const stretch=Math.abs(Math.sin(turn*Math.PI/180)),width=(length+1.79)*(.805+.195*stretch);
 return [Math.max(width*(tall?1:1.12),aspect*(van?4.67:4.1)),x,z,turn+a*180/Math.PI,van?10.8:door?9.8:8.7,van?.956:.76,tall?32:24,tall?-.048:0]
}
