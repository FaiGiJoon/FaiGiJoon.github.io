/* Cinematic look: one switch over volumetric fog, colour grade, rain rings, lit
   rain, wet PBR surfaces and raised road studs. The shaders live beside the
   passes they extend (03, 04, 05, 21); this file drives them. */
window.createCinematic=function(scene,surface,optics,effects){
 const T=THREE;
 // Raised studs: amber on the centre line, white on the edge lines, mid-block only.
 const spots=[];
 for(let road=-600;road<=600;road+=120)for(let block=-600;block<600;block+=120)for(let s=18;s<=102;s+=12)
  for(const off of [0,-9.12,9.12]){
   spots.push([road+off,block+s,0,off?1:0],[block+s,road+off,Math.PI/2,off?1:0]);
  }
 const body=new T.CylinderGeometry(.085,.14,.045,4,1).rotateY(Math.PI/4).translate(0,.022,0);
 const geo=new T.InstancedBufferGeometry();
 geo.index=body.index;geo.setAttribute('position',body.attributes.position);geo.setAttribute('normal',body.attributes.normal);
 geo.setAttribute('spot',new T.InstancedBufferAttribute(new Float32Array(spots.flat()),4));geo.instanceCount=spots.length;
 const u={player:surface.uniforms.player,dusk:surface.uniforms.dusk,fogC:surface.uniforms.fogC,fogD:surface.uniforms.fogD};
 const studs=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,vertexShader:`
  attribute vec4 spot;uniform vec4 player;varying vec3 n;varying float tone,lit,dist;
  void main(){
   float c=cos(spot.z),s=sin(spot.z);mat2 m=mat2(c,-s,s,c);
   vec3 p=position;p.xz=m*p.xz+spot.xy;
   n=normal;n.xz=m*n.xz;tone=spot.w;
   vec2 d=spot.xy-player.xy,f=vec2(sin(player.z),-cos(player.z));
   float ahead=dot(d,f),side=abs(dot(d,vec2(-f.y,f.x)));
   lit=smoothstep(1.5,6.,ahead)*exp(-ahead*.022)*exp(-pow(side/(3.+ahead*.3),2.));
   dist=length(cameraPosition-p);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,fragmentShader:`
  varying vec3 n;varying float tone,lit,dist;uniform float dusk,fogD;uniform vec3 fogC;
  void main(){
   vec3 tint=mix(vec3(1.,.48,.06),vec3(.85,.95,1.),tone);
   float face=1.-abs(normalize(n).y);
   vec3 c=vec3(.10,.11,.13)*(.6+.4*n.y)+tint*(.05+lit*(2.6+4.*max(dusk,0.))*(.25+face));
   gl_FragColor=vec4(mix(c,fogC,1.-exp(-fogD*fogD*dist*dist)),1.);
  }`}));
 studs.name='Road studs';studs.frustumCulled=false;studs.layers.set(2);scene.add(studs);
 const f=optics.film;f.noiseMap.value=surface.uniforms.noiseMap.value;
 const glow=new T.Color(0x2a1c3c);
 return {studs,update(params,car,rain,wet,dusk,cover){
  const on=params.film===0,night=Math.max(dusk,0),dawn=Math.max(-dusk,0);
  f.film.value=surface.uniforms.film.value=+on;
  if(effects)effects.film.value=+on;
  Eden.weathering.wetness.value=on?wet*(1-cover):0;
  // The Performance preset keeps the grade and skips the ray march.
  f.mist.value=on&&params.quality!==3?(.0035+.013*rain+.0035*night+.006*dawn)*(1-cover):0;
  f.fogTint.value.copy(scene.fog.color).multiplyScalar(1-.45*night).lerp(glow,.3*night);
  f.beam.value.set(car.x,car.z,car.yaw,.25+.75*night+.2*rain);
  studs.visible=on;
 }};
};
