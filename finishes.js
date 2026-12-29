import * as T from './vendor/three.js';
// A still light study (from the Cycles camera) is projected in WORLD space.
// Its UVs stay attached to the physical stones while the camera moves.
// Off the photographed area the regular seamless PBR textures take over.
export function lightStudy(wall,floor,plate){
 const c=new T.PerspectiveCamera(17,1.6,.1,200);
 const t=new T.Vector3(-1.28,.54,6.25),a=43*Math.PI/180,b=32*Math.PI/180;
 c.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(18.06/3.2/Math.tan(8.5*Math.PI/180)).add(t);
 c.lookAt(t);c.updateMatrixWorld();
 const projector=c.projectionMatrix.clone().multiply(c.matrixWorldInverse);
 plate.colorSpace=T.SRGBColorSpace;plate.anisotropy=4;
 for(const m of [wall,floor]){
  const masonry=m===wall;m.userData.daylight={value:0};
  m.customProgramCacheKey=()=>masonry?'ashlar':'piazza';
  m.onBeforeCompile=s=>{
   s.uniforms.dusk=m.userData.daylight;s.uniforms.projection={value:projector};s.uniforms.plate={value:plate};
   s.vertexShader='varying vec3 localStone;uniform mat4 projection; varying vec4 spot;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nlocalStone=(modelMatrix*vec4(transformed,1.)).xyz;spot=projection*vec4(localStone,1.);');
   s.fragmentShader='uniform float dusk; varying vec3 localStone;uniform sampler2D plate; varying vec4 spot;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec2 uvp=spot.xy/spot.w*.5+.5;
     vec2 radius=min(uvp,1.-uvp);
     float coverage=smoothstep(0.,.1,min(radius.x,radius.y))*smoothstep(-.46,-.12,localStone.z);
     vec3 glints=texture2D(plate,uvp).rgb;
     vec3 whiteBalance=${masonry?'vec3(2.15,2.36,2.65)':'vec3(1.44,1.64,1.83)'};
     diffuseColor.rgb *= mix(vec3(1.), clamp(whiteBalance*glints,vec3(.18),vec3(1.48)), coverage*${masonry?'0.76':'0.82'}*(1.-dusk*.83));
     float mottling=texture2D(plate,fract(localStone.xz*.037+localStone.yy*.084)).g;
     // Distance darkening along the inner face of the arch, feathered across the threshold.
     float shade=1.-smoothstep(1.59,2.64,abs(localStone.x));
     float tunnel=shade*(1.-smoothstep(-2.14,1.62,localStone.z));
     diffuseColor.rgb*=1.-.29*tunnel;
     
     diffuseColor.rgb*=.939+.116*mottling;
     ${masonry?'diffuseColor.rgb*=.82+.18*smoothstep(0.,.89,localStone.y);':''}
     `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     vec3 wallPos=vec3(abs(localStone.x),localStone.y,localStone.z);
     vec2 halo=vec2(wallPos.x-2.84,wallPos.z-.82);
     float falloff=dot(halo,halo)+wallPos.y*wallPos.y*.162;
     float graze=exp(-abs(wallPos.z)*.93)*exp(-wallPos.y*.55)*pow(max(.0,cos((wallPos.x-3.)*1.1)),4.);
     float cut=1.-smoothstep(.6,5.3,wallPos.y);
     float lamp=.65/(.88+falloff)+graze*.59;
     totalEmissiveRadiance+=dusk*diffuseColor.rgb*vec3(2.49,1.15,.41)*lamp*cut;
     `)
  }
 }
}
