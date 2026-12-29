// While the visitor is moving around the car use the already available
// near shell. The moving cabin, its animated joints and the glass stay in
// the same coordinates. Return to the original shell before the last draw.
import {mount} from '../garage.js';
export function touring(u,asset){
 const low=mount(asset),near=[];
 low.visible=false;u.group.add(low);
 low.traverse(o=>{
  if(!o.isMesh)return;
  if(o.userData.fitting||o.name==='Shadow hull'||/^Wing Glass /.test(o.material.name))o.visible=false;

 });
 u.body.traverse(o=>{
  if(!o.isMesh||!o.material?.name||/^Wing Glass /.test(o.material.name))return;
  if(!o.userData.fitting)near.push(o)
 });
 let on=false;
 return function motion(active,night){
  if(active!==on){
   on=active;
   for(const o of near)o.visible=!active;
   low.visible=active
  }
  if(!active)return;
  low.userData.setDoor(u.angle*u.angle*(3-2*u.angle));
  low.userData.setDoor(u.driver*u.driver*(3-2*u.driver),true);
  low.userData.illuminate(night,0);
  for(let i=0;i<4;i++)low.userData.wheels[i].spin.rotation.copy(u.body.userData.wheels[i].spin.rotation)
 }
}
