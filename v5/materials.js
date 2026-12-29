// Shared between viewer, packaged GLBs and Blender material audit.
const leather={
 ghost:['box','pore'],s680:['silk','s680-quilt'],w221:['hide','pin'],
 w222:['silk','pin'],w223:['box','pore'],vclass:['hide','pore']
};
export function pattern(id,name){
 const [smooth,ventilated]=leather[id]||leather.ghost;
 return {'Cabin Nappa':smooth,'Cabin Charcoal':'dashboard','Cabin Quilt':ventilated,'Cabin Carpet':'velvet','Cabin Alcantara':'velvet','Cabin Veneer':'walnut','Hide':smooth,'Oxblood':smooth,'Padded leather':ventilated}[name]
}
export const depth=key=>({walnut:.26,velvet:.38,pore:.71,pin:.74,'s680-quilt':.95,dashboard:.54,box:.63,silk:.62}[key]||.46);
