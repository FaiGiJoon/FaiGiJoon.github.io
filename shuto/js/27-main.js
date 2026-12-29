
(async()=>{
'use strict';
const $=id=>document.getElementById(id), T=THREE, url=new URLSearchParams(location.search);
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h)), lerp=(x,y,k)=>x+k*(y-x);
const mix=(x,y,dt,f)=>lerp(x,y,1-Math.exp(-dt*f));
const angle=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x));
async function stage(label,k){$('stage').innerText=label;$('bar').style.transform='scaleX('+k+')';await new Promise(res=>requestAnimationFrame(()=>setTimeout(res,5)))}
const params={film:0,light:0,quality:0,cam:0,weather:0,vehicle:0,hud:true,muted:false,paused:false,fps:false,route:0,color:0};
const options={film:['Cinematic','Classic'],light:['Afterglow','Blue hour','Nightfall','Sunrise'],quality:['Adaptive','High','Ultra','Performance'],cam:['Chase','Low chase','Bonnet','Cockpit','Wide','Driver cam'],weather:['Dynamic','Clear','Drizzle','Storm'],vehicle:createCar.models.map(m=>m.name),color:['Solar','Glacier','Vermilion','Aegean','Carbon','Jade','Volt','Ultraviolet','Sakura']};
const paints=[0xff8212,0xecf3ff,0xda1421,0x1467de,0x222939,0x0ae4a4,0xffc61a,0x5a26d0,0xff5d9e];
// Supercar catalogue (18-garage.js): models 2+ are kit variants of chassis 0/1.
// Cockpit/driver camera offsets and the demo driver follow the base chassis.
const baseOf=()=>createCar.models[params.vehicle]?.base??0;
await stage('PREPARING THE RENDERER',.1);
await window.PACKS;
if(!$('gl').getContext('webgl2',{powerPreference:'high-performance',antialias:false,alpha:false,stencil:false})){
 throw new Error('WebGL 2 is unavailable. Enable hardware acceleration and reopen in Chrome or Edge.');
}
const renderer=new T.WebGLRenderer({canvas:$('gl'),powerPreference:'high-performance',antialias:false,alpha:false,stencil:false});
renderer.info.autoReset=false;
const gl=renderer.getContext();
if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw Error('The HDR renderer requires floating point color buffers.');
renderer.debug.onShaderError=(gl,p,v,f)=>{throw Error([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join(' '))};
const optics=await createOptics(renderer,$('gpu'),url.has('gl'));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.073,950);
scene.background=new T.Color(0x203149);
scene.fog=new T.FogExp2(0x526680,.0058);
const ambient=new T.HemisphereLight(0xbce6ff,0xaa7f8c,1.48),key=new T.DirectionalLight(0xffd7a8,2.15);
key.position.set(5,7,-6);
const rim=new T.DirectionalLight(0x87dfff,.84);rim.position.set(-4,3,4);
scene.add(ambient,key,rim);
// Bound HDR radiance at the source. A singular normal in an outlying pixel
// must never feed a non-finite value to the importance-sampled environment.
T.ShaderChunk.opaque_fragment=T.ShaderChunk.opaque_fragment.replace('gl_FragColor =',`
 outgoingLight=mix(clamp(outgoingLight,vec3(0.),vec3(64.)),max(diffuseColor.rgb,vec3(.001)),isnan(outgoingLight));
 gl_FragColor =`);
const surface=createSurface(scene);
await stage('DRAWING THE KŌSEI SKYLINE',.23);
const city=window.createCity?.(scene);
const arcology=window.createArcology?.(scene);
await stage('FILLING THE RIVER BASIN',.36);
const tidal=window.createTidal?.(scene,surface);
await stage('GROWING THE CANOPY',.46);
const biome=window.createBiome?.(scene);
await stage('LIGHTING THE STREETS',.55);
const streets=window.createStreets?.(scene);
const train=window.createTrain?.(scene);
const props=window.createProps?.(scene,streets);
const population=window.createPopulation?.(scene);
await stage('WAKING KŌRYŪ',.62);
const wyrm=window.createWyrm?.(scene);
await stage('OPENING ROUTE 1',.66);
const expansion=window.createExpansion?.(scene,surface);
const layers=[arcology,tidal,biome,props,population,train,wyrm,expansion].filter(Boolean);
await stage('OPENING THE GARAGE',.7);
const life=createLife(scene);
const race=createRace(scene);
const sound=window.createSound?.();
const effects=window.createEffects?.(scene,camera);
const cinematic=createCinematic(scene,surface,optics,effects);
let lighting;
let driver=createDriver(0),state=driver.state;driver.reset(-3,68,0);
const controls={gas:0,brake:0,turn:0,handbrake:0},keys=new Set();
const previous={...state},display={...state},fixed=1/120;
const studio=createPhotoStudio(camera,optics,keys,()=>action('photo'));
let autopilot=false,cinema=false,tourStart=0,serpent=0,idle=true,origin=0,darkness=0;
const frameTarget=new T.Vector3();
function toggleTour(enable){
 if(enable&&race.mode!=='free'){race.stop();autopilot=false}
 cinema=enable;keys.clear();snap=true;orbit=lift=0;drag=null;
 if(enable){tourStart=clock;serpent=0;idle=false;params.cam=0;resetAt({x:-3,z:68,yaw:0});started=true;pause(false)}
 $('touch').hidden=cinema;$('mobileMenu').hidden=cinema;
}
function aerial(){
 const age=(clock-tourStart)%48,k=Math.floor(age/8),u=age/8-k,phase=u*Math.PI;
 const fly=(X,Y,Z,x,y,z,f=52)=>{
  camera.position.set(X,Y,Z);camera.fov=f;
  camera.lookAt(frameTarget.set(x,y,z));camera.updateProjectionMatrix();camera.updateMatrixWorld();
 };
 camera.near=.16;
 if(k===0)fly(-5.8+5.2*u,1.15+3.45*u,73.8-2.9*u,-2,2+6*u,55-44*u,56);
 if(k===1)fly(5-5*u,4.85+2.2*u,51-u*30,-31,7.5,29,48);
 if(k===2){
  const a=wyrm.at(age,frameTarget),diff=19.4-3.4*u;
  fly(6.8+2.7*u,a.y-5.7+9.6*u,a.z+diff,a.x+1.3,a.y+.75,a.z+2.9,54-3.1*u);
 }
 if(k===3)fly(-246-25*u,27+7*Math.sin(phase),110-124*u,-308,9,-73-44*u,54);
 if(k===4)fly(-13+u*20,28+14*u,-215-39*u,45,68,-300,61);
 if(k===5)fly(8-13*u,94-69*u,94-24*u,0,6+6*u,0,56);
}
let car,frames=0,clock=0,wet=.93,rain=.21,dtBank=0,camYaw=0,orbit=0,lift=0,drag=null;
let fov=57,camPitch=0,started=false,snap=true,displayFps=0,sec=0,fcount=0,hud,toast='',toastTime=0;
const samples=new Float32Array(240);
let samplesCount=0,p99=0;
let scale=1,firstPaint=true,dirty=true,points=0,combo=0,comboGrace=0;
function resize(){
 dirty=true;
 const px=clamp(window.devicePixelRatio||1,1,2);
 const q=params.quality,mobile=matchMedia('(pointer:coarse)').matches;
 const cap=[mobile?1240:2200,2000,3200,1366][q],dpr=Math.min(px,cap/innerWidth)*(q===0?scale:q===3?.88:1);
 const w=Math.floor(innerWidth*dpr/2)*2||2,h=Math.floor(innerHeight*dpr/2)*2||2;
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 optics.resize(w,h,(q===2?4:q===1?2:0));
 const m=q===2?.82:q===3?.36:.55;surface.resize(w*m,h*m);hud?.resize();
}
addEventListener('resize',resize);resize();
// Layer 1 is still drawn in the plane reflection but is omitted from the
// small cubemap: aisle furniture and subpixel pedestrians contribute little.
camera.layers.enable(1);camera.layers.enable(2);setReflectionLayers();
function setReflectionLayers(){

 for(const obj of scene.children){
  obj.traverse(o=>{
    if(!o.isMesh)return;
    if(o.parent===population.group||o.geometry.attributes.motion||o.name==='Storefront detailing'||
        /^(props\/(Pump|Rail|Detail|Rim)|Signal details|Pole transformers|Street furniture|Tidal \/ (Cliff|Foothill|Vapour))/.test(o.name))o.layers.set(1);
  });
 }
}
const cubeType={type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter};
const envRT=new T.WebGLCubeRenderTarget(128,cubeType),probeRT=new T.WebGLCubeRenderTarget(256,cubeType);
const envCamera=new T.CubeCamera(.2,500,envRT),probe=new T.CubeCamera(.42,390,probeRT);
probe.coordinateSystem=renderer.coordinateSystem;probe.updateCoordinateSystem();
const rearRT=new T.WebGLRenderTarget(768,256,{type:T.HalfFloatType});
const rearCamera=new T.PerspectiveCamera(38,3,.08,510);
rearCamera.layers.enable(1);
const mirrorParts=[],eyePoint=new T.Vector3();
let inCabin=false;
function fitMirrors(){
 mirrorParts.length=0;
 for(const name of ['RearView','WingView']){
  const m=car.root.getObjectByName(name);
  if(!m)continue;
  const cabin=name==='RearView';
  const feed=new T.ShaderMaterial({uniforms:{image:{value:rearRT.texture}},side:T.DoubleSide,
   vertexShader:`varying vec2 coord;
     void main(){
       coord=vec2(1.-uv.x,uv.y);
       ${cabin?'coord=(coord-.5)*vec2(.67,.56)+.5;':'coord=(coord-.5)*vec2(.51,.76)+vec2(.50-.205*sign(position.x),.48);'}
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`varying vec2 coord;uniform sampler2D image;
     void main(){gl_FragColor=vec4(texture2D(image,clamp(coord,0.,1.)).rgb*vec3(.68,.76,.86)+vec3(.008,.012,.019),1.);}`});
  mirrorParts.push({m,standard:m.material,feed});
 }
}
function rearView(){
 const inside=studio.active?inCabin:!cinema&&params.cam===3&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight');
 for(const part of mirrorParts)part.m.material=inside?part.feed:part.standard;
 if(!inside)return;
 rearCamera.position.set(display.x-Math.sin(display.yaw)*2.3,1.21,display.z+Math.cos(display.yaw)*2.3);
 rearCamera.rotation.set(-.06,-display.yaw+Math.PI,0,'YXZ');
 car.root.visible=false;
 renderer.setRenderTarget(rearRT);renderer.render(scene,rearCamera);car.root.visible=true;
}
// Enclosed cabin details cannot be seen from the road's virtual camera.
function restrictCabin(c){
 c.root.traverse(o=>{
   if(!o.isMesh)return;
   if(o.geometry.name.startsWith('driver/')||/^(Ultrasuede|Cabin satin|Nappa|Instruments|Wheel |Dial markings|Tachometer|Speedometer|Boost)/.test(o.name))
    o.layers.set(2);
 });
 return c
}
function useCar(){
 if(car){scene.remove(car.root);for(const part of mirrorParts)part.feed.dispose();car.dispose()}
 car=restrictCabin(createCar(params.vehicle,paints[params.color]));scene.add(car.root);
 fitMirrors();
 if(lighting)car.root.traverse(lighting.configure);
 const mats=new Set();
 car.root.traverse(o=>{if(o.material&&['paint','pearl','glass','chrome','alloy','rim','carbon'].includes(o.material.name))mats.add(o.material)});
 for(const material of mats){
  const own=material.onBeforeCompile; // livery patch from 18-garage.js, if any
  if(material.userData.livery)material.customProgramCacheKey=()=>'shuto-livery+street';
  material.onBeforeCompile=shader=>{
   own.call(material,shader);
   shader.uniforms.streetProbe={value:probeRT.texture};
   const sample=T.ShaderChunk.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;',`
    vec3 live=textureCubeLodEXT(streetProbe,reflectVec,clamp(roughness*6.1-.25,0.,5.)).rgb;
    live=mix(live,vec3(.034,.045,.065),smoothstep(.04,.48,-reflectVec.y));
    return mix(envMapColor.rgb,live*1.49,.93-.53*roughness)*envMapIntensity;`);
   shader.fragmentShader='uniform samplerCube streetProbe;\n'+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',sample);
  };
 }
}
useCar();
const opponents3D=life.rivals.map((g,i)=>{
 const aiCar=createCar(i===1?0:1,[0x00d1ed,0xe81438,0xe4e946][i]);
 g.add(aiCar.root);return restrictCabin(aiCar);
});
function takeProbe(all){
 car.root.visible=false;surface.ground.visible=false;
 probe.position.set(state.x,1.05,state.z);probe.updateMatrixWorld(true);
 if(all){
  envCamera.position.copy(probe.position);
  envCamera.update(renderer,scene);
  scene.environment=scene.userData.fleetEnv=envRT.texture;
  probe.update(renderer,scene);
 }
 else if((!cinema||camera.position.distanceToSquared(car.root.position)<2200)&&
          (params.quality!==3&&!(params.quality===0&&scale<.84)||frames%2===0)){
  const k=params.quality===3||(params.quality===0&&scale<.84)?Math.floor(frames/2):frames;
  const active=[0,1,4,5,0,1,4,5,2];
  const n=params.quality===2?2:1;
  for(let j=0;j<n;j++){
   const face=active[(k*n+j)%active.length];
   renderer.setRenderTarget(probeRT,face);renderer.render(scene,probe.children[face]);
  }
 }
 renderer.setRenderTarget(null);surface.ground.visible=true;car.root.visible=true;
}
function notice(s,time=2){toast=s;toastTime=time}
function resetAt(pos){
 driver.reset(pos.x,pos.z,pos.yaw);state=driver.state;
 snap=true;orbit=lift=0;combo=comboGrace=0;dtBank=0;Object.assign(previous,state);
}
function recover(){
 if(race.mode!=='free'&&race.mode!=='finish'){resetAt(race.respawn());return}
 const outside=globalThis.SHUTO_WORLD?.recover?.(state);if(outside){resetAt(outside);return}
 const nearest=x=>clamp(Math.round(x/120)*120,-600,600);
 const x=nearest(state.x),z=nearest(state.z);
 if(Math.abs(x-state.x)<Math.abs(z-state.z)){
  const dir=(Math.abs(state.z)>570?state.z:Math.cos(state.yaw))>=0?1:-1;
  resetAt({x:x-2.6*dir,z:state.z,yaw:dir>0?0:Math.PI})
 }else{
  const dir=(Math.abs(state.x)>570?-state.x:Math.sin(state.yaw))>=0?1:-1;
  resetAt({x:state.x,z:z-2.6*dir,yaw:dir*Math.PI/2})
 }
}
const mute=()=>sound?.mute(params.paused||params.muted||studio.active);
function pause(toggle=!params.paused){params.paused=toggle;keys.clear();mute();hud?.panel();last=performance.now()}
function action(a,dir=1){
 dirty=true;
 if(a==='photo'){
  studio.enable(!studio.active);drag=null;pause(false);snap=true;
  $('touch').hidden=studio.active||cinema;$('mobileMenu').hidden=studio.active||cinema;return
 }
 if(a==='home'){
  if(cinema)toggleTour(false);
  race.stop();autopilot=false;params.cam=0;started=true;idle=true;origin=clock;serpent=0;
  resetAt({x:-3,z:68,yaw:0});pause(false);return
 }
 if(a==='tour'){toggleTour(!cinema);if(!cinema)pause(false);return}
 if(cinema&&['race','demo','reset','free','cam','vehicle'].includes(a))toggleTour(false);
 if(a==='atlas'){atlas.toggle();return}
 if(a==='resume'){pause(false);return}
 if(a==='race'||a==='demo'){
  started=true;idle=false;serpent=0;life.clearGrid();resetAt(race.start(params.route));autopilot=race.demo=a==='demo';pause(false);return
 }
 if(a==='free'){race.stop();autopilot=false;pause(false);notice('FREE DRIVE');return}
 if(a==='reset'){recover();pause(false);return}
 if(a==='fullscreen'){if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});else document.documentElement.requestFullscreen?.()?.catch(()=>{});return}
 if(a==='route'){params.route=(params.route+dir+race.routes.length)%race.routes.length;notice(race.routes[params.route].name.toUpperCase())}
 if(options[a]){
  const vals=options[a];params[a]=(params[a]+dir+vals.length)%vals.length;
  notice(vals[params[a]].toUpperCase());
  if(a==='quality'){scale=1;samplesCount=0;p99=0;resize()}
  if(a==='cam'){snap=true;orbit=lift=0}
  if(a==='vehicle'){
   if(race.mode!=='free')race.stop();autopilot=false;
   driver=createDriver(params.vehicle);resetAt(state);params.color=createCar.models[params.vehicle].paint??(params.vehicle?1:0);useCar();
  }
  if(a==='color')car.paint.color.setHex(paints[params.color]);
 }
 if(a==='muted'||a==='hud'||a==='fps'){params[a]=!params[a];mute();if(a==='muted')notice(params.muted?'AUDIO OFF':'AUDIO ON')}
 if(params.paused&&!atlas.open)hud?.panel();
}
function onKey(e){
 const k=e.code;
 if(k==='F5'||e.altKey||e.ctrlKey||e.metaKey)return;
 if(k.startsWith('Arrow')||['Tab','Space','Enter','F3','Home'].includes(k))e.preventDefault();
 if(e.repeat)return;
 sound?.unlock();
 if(studio.active){keys.add(k);studio.action(k);return}
 if(atlas.open){atlas.key(k);return}
 if(cinema&&['KeyJ','KeyW','KeyA','KeyD','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','Tab'].includes(k)){toggleTour(false);if(params.paused)pause(false);if(k==='KeyJ'||k==='Escape')return}
 if(k==='Tab'&&!params.paused){atlas.toggle();return}
 if(k==='Escape'||k==='KeyP'){pause();return}
 if(params.paused){hud?.key(k);return}
 keys.add(k);
 const commands={KeyI:'photo',Home:'home',KeyL:'light',KeyK:'film',KeyJ:'tour',KeyR:'race',KeyY:'demo',KeyQ:'route',KeyT:'weather',KeyC:'cam',KeyG:'vehicle',KeyV:'color',KeyH:'hud',KeyB:'reset',KeyF:'fullscreen',KeyM:'muted',F3:'fps',KeyX:'free'};
 if(commands[k])action(commands[k]);
 if(k==='Enter')action('race');
}
addEventListener('keydown',onKey);addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('pointerdown',e=>{
 sound?.unlock();if(studio.active){studio.down(e);return}if(params.paused)return;
 if(cinema){toggleTour(false);return}
 const key=e.target.dataset.code;
 if(key){keys.add(key);e.target.setPointerCapture(e.pointerId);return}
 if(e.target.tagName==='CANVAS'&&e.button===0){drag={id:e.pointerId,x:e.clientX,y:e.clientY};e.target.setPointerCapture(e.pointerId)}
});
addEventListener('pointermove',e=>{if(studio.active){studio.move(e);return}if(drag?.id===e.pointerId){orbit+=(drag.x-e.clientX)*.006;lift=clamp(lift+(e.clientY-drag.y)*.015,-1.12,5);drag.x=e.clientX;drag.y=e.clientY}});
function release(e){if(studio.active)studio.release(e);if(e.target.dataset.code)keys.delete(e.target.dataset.code);if(drag?.id===e.pointerId)drag=null}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
$('mobileMenu').onclick=()=>pause();
addEventListener('blur',()=>{keys.clear();drag=null;if(started&&!studio.active&&!url.has('test'))pause(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!studio.active)pause(true)});
let padBtns=[];
function input(){
 if(atlas.open)return;
 const pad=navigator.getGamepads?.()[0];
 const axis=pad?.axes[0]||0,b=i=>pad?.buttons[i]?.value||0,held=(a,b)=>keys.has(a)||keys.has(b);
 if(pad){for(const [i,name] of [[0,'hand'],[1,'reset'],[2,'cam'],[3,'race'],[9,'pause'],[12,'up'],[13,'down'],[14,'left'],[15,'right']]){
   const hit=b(i)>.5;
   if(hit&&!padBtns[i]){
    sound?.unlock();
    if(name==='pause')pause();
    else if(params.paused)hud?.key(({hand:'Enter',reset:'Escape',up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'})[name]);
    else if(i!==0&&i<4)action(name);
   }padBtns[i]=hit;
 }}
 controls.turn=clamp(+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+Math.sign(axis)*Math.max(0,(Math.abs(axis)-.1)/.9),-1,1);
 controls.gas=Math.max(+held('KeyW','ArrowUp'),b(7));controls.brake=Math.max(+held('KeyS','ArrowDown'),b(6));controls.handbrake=Math.max(+keys.has('Space'),b(0));
 if(!params.paused&&(controls.gas||controls.brake||controls.turn||controls.handbrake)){
  if(cinema)toggleTour(false);started=true;idle=false;
  if(autopilot){autopilot=false;notice('MANUAL CONTROL')}
 }
}
function updateCamera(dt){
 const s=display,v=Math.abs(s.speed),c=params.cam;
 if(!drag){orbit=mix(orbit,0,dt,5);lift=mix(lift,0,dt,5)}
 const back=keys.has('ShiftLeft')||keys.has('ShiftRight');
 const side=c===2?0:clamp(s.angle||0,-.55,.55)*.51;
 let goal=s.yaw+(c===3?0:side);
 camYaw+=angle(camYaw,goal)*(snap||c===2||c===3?1:1-Math.exp(-dt*(8.8+Math.min(4,v*.11))));
 const yaw=camYaw+orbit+(back?Math.PI:0);
 const driverCam=c===5&&!back&&!cinema;
 const cabin=c===3&&!back&&!cinema;
 car.root.getObjectByName('glass').visible=!cabin&&!driverCam;
 if(car.helmet)car.helmet.visible=!cabin;
 camera.near=cabin?.035:.073;
 if(cinema){aerial();return}
 if(driverCam){
   const body=car.root.children[0].children[0],v=baseOf();
   camera.position.set(-.28,1.01+.038*v,-.214+.149*v);body.localToWorld(camera.position);
   frameTarget.set(.356,.871+.038*v,.145+.149*v);body.localToWorld(frameTarget);
   camera.lookAt(frameTarget);
   camera.rotateY(orbit);camera.rotateX(.095*lift);
   camera.near=.023;camera.fov=57;camera.updateProjectionMatrix();camera.updateMatrixWorld();snap=false;return
 }
 if(cabin){
   const cx=.367,cz=.187+.149*baseOf();
   const y=1.003+.038*baseOf();
   const body=car.root.children[0].children[0];
   camera.position.set(cx,y,cz);body.localToWorld(camera.position);
   camera.rotation.order='YXZ';
   camera.rotation.set(-.103+.075*clamp(lift,-1,1)+s.pitch*.7,-yaw,s.roll*.64);
   camera.fov=69+Math.min(7,v*.126);camera.updateProjectionMatrix();camera.updateMatrixWorld();snap=false;return;
 }
 const dist=[6.34,5.68,-.49,5.94,8.9,6.3][c]+(c===2?0:Math.min(.66,v*.012));
 const h=[2.12,1.24,1.23,1.95,3.45,2.1][c]+lift,hood=c===2;
 const look=[1.34,.98,1.2,.95,.86,1.34][c];
 const shake=s.impact*.063;
 camera.position.set(s.x-Math.sin(yaw)*dist,Math.max(.45,h+s.heave*.36+shake*Math.sin(clock*137)),s.z+Math.cos(yaw)*dist);
 const nearX=Math.round(s.x/120)*120,nearZ=Math.round(s.z/120)*120;
 if(Math.max(Math.abs(s.x),Math.abs(s.z))<630&&Math.abs(camera.position.x-nearX)>10&&Math.abs(camera.position.z-nearZ)>10){
  if(Math.abs(s.x-nearX)<Math.abs(s.z-nearZ))camera.position.x=clamp(camera.position.x,nearX-9.86,nearX+9.86);
  else camera.position.z=clamp(camera.position.z,nearZ-9.86,nearZ+9.86);
 }
 const lead=hood?15:3.15;
 camera.lookAt(s.x+Math.sin(yaw)*lead,Math.max(.12,look+.11*lift),s.z-Math.cos(yaw)*lead);
 const target=[57,55,68,55,60,57][c]+Math.min(11,v*.205);
 fov=snap?target:mix(fov,target,dt,3.1);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();snap=false;
}
const fogClear=new T.Color(0x66849c),fogWet=new T.Color(0x394864),fogBlue=new T.Color(0x142844),gold=new T.Color(0xffd7a8),violet=new T.Color(0x8abcdc);
function weather(dt){
 // Dynamic weather: drizzle at the start, clearing to sun, clouds building, a storm, and back.
 const cycle=[[0,.3],[100,.22],[160,0],[330,0],[380,.14],[440,.45],[500,1],[560,.62],[640,.3]];
 const ct=clock%640;let dynamic=.3;
 for(let i=1;i<cycle.length;i++)if(ct<=cycle[i][0]){const [t0,a0]=cycle[i-1],[t1,a1]=cycle[i],k=(ct-t0)/(t1-t0);dynamic=a0+(a1-a0)*k*k*(3-2*k);break}
 const target=[dynamic,0,.3,1][params.weather];
 rain=mix(rain,target,dt,.91);wet=mix(wet,Math.pow(target,.225),dt,params.weather?.57:.11);
 scene.fog.density=.00345+rain*.0026;
 darkness=mix(darkness,[0,.61,1,-.42][params.light],dt,1.36);
 const night=Math.max(darkness,0);
 surface.uniforms.dusk.value=darkness;optics.sun.dusk.value=darkness;
 scene.fog.color.copy(fogClear).lerp(fogWet,rain).lerp(fogBlue,night);
 key.color.copy(gold).lerp(violet,night);
 ambient.intensity=(1.31-.42*rain)*(1.-.72*darkness);key.intensity=(2.35-1.42*rain)*(1.-.89*darkness);rim.intensity=.6+.18*rain+.26*night;
}
const hybrid=[];
function advance(dt){
 clock+=dt;serpent=cinema?(clock-tourStart)%48:idle?.26+.71*Math.sin((clock-origin)*.41-.375):serpent+dt;weather(dt);toastTime-=dt;
 let opponents=life.traffic;
 if(race.mode!=='free'){hybrid.length=0;hybrid.push(...life.traffic,...race.ai);opponents=hybrid}
 const step=fixed;dtBank+=dt;
 while(dtBank>=step){
  Object.assign(previous,state);
  if(autopilot&&race.mode==='racing')Object.assign(controls,showrun(baseOf(),race,state,wet));
  if(!cinema&&race.mode!=='countdown'&&race.mode!=='finish')driver.step(step,controls,wet,opponents);
  race.update(step,state,life.traffic,wet);
  dtBank-=step;
 }
 if(!params.paused)sound?.update(dt,race.mode==='finish'?{...state,load:0,speed:0,slip:0,rpm:990,impact:0,passL:0,passR:0}:state,controls,rain,driver.spec?.voice??params.vehicle);
 if(state.drift>.17&&Math.abs(state.speed)>6&&race.mode!=='finish'&&!race.demo){
  combo+=state.drift*Math.abs(state.speed)*dt*8;comboGrace=.65;
 }else if((comboGrace-=dt)<=0&&combo>0){
  if(combo>=10){points+=Math.floor(combo);notice('DRIFT  +'+Math.floor(combo),1.45)}combo=0;
 }
 if(state.impact>.7)combo=0;
}
function sync(dt){
 Object.assign(display,state);
 for(const name of ['x','z','yaw','heave','pitch','roll','steer','angle']){
  display[name]=lerp(previous[name],state[name],dtBank/fixed);
 }
 car.root.position.set(display.x,0,display.z);car.root.rotation.y=-display.yaw;
 car.update(race.mode==='finish'?0:dt,display,wet);
 if(!studio.active)updateCamera(dt);
 else{
  if(car.helmet)car.helmet.getWorldPosition(eyePoint);
  inCabin=!!car.helmet&&camera.position.distanceToSquared(eyePoint)<.148;
  const local=car.root.worldToLocal(frameTarget.copy(camera.position));
  const inside=Math.abs(local.x)<.67&&Math.abs(local.z-.149*baseOf())<.61&&local.y<1.14+.038*baseOf();
  car.root.getObjectByName('glass').visible=!inCabin&&!inside;
  if(car.helmet)car.helmet.visible=!inCabin
 }
 city?.update(dt,clock,camera,wet);streets?.update(dt,clock,camera,wet);
 for(const layer of layers)layer.update(dt,layer===wyrm&&cinema?(clock-tourStart)%48:clock,camera,wet,display,layer===wyrm?serpent:undefined);
 if(wyrm){surface.uniforms.wyrm.value.copy(wyrm.shadow);surface.uniforms.wing.value=wyrm.wing}
 if(!params.paused)sound?.biome?.(dt,camera,wyrm?.head,wyrm?.beat,clock,rain*(1-(globalThis.SHUTO_WORLD?.cover||0)),train);
 for(let i=0;i<life.rivals.length;i++){
  const g=life.rivals[i],a=race.ai[i];g.visible=race.mode!=='free'&&!!a?.active;
  if(g.visible){
    g.position.set(a.x,0,a.z);g.rotation.y=-a.yaw;g.userData.brake=a.brake||0;
    const aiCar=opponents3D[i];
    aiCar.root.visible=Math.hypot(a.x-state.x,a.z-state.z)<56;
    g.children[0].layers.mask=aiCar.root.visible?0:1;
    if(aiCar.root.visible)aiCar.update(dt,race.mode==='finish'?{speed:0,brake:1}:a,wet);
  }
 }
 life.update(dt,clock,camera,wet,race.mode!=='free',state);
 effects?.update(dt,clock,display,camera,wet,rain*(1-(globalThis.SHUTO_WORLD?.cover||0)),controls);
}
const api={params,options,race,action,pause,notice,controls,keys,get state(){return state},get car(){return car},get studio(){return studio.active},get cinema(){return cinema},get started(){return started},get autopilot(){return autopilot},
 get ui(){return {time:clock,wet,rain,toast,toastTime,fps:displayFps,combo,points,mode:optics.mode,vehicles:life.traffic,camYaw,dragging:!!drag}},
 data:()=>({serpent,mode:optics.mode,width:optics.rt.width,height:optics.rt.height,fps:displayFps,p99,frames,draw:renderer.info.render.calls,tris:renderer.info.render.triangles,clock,x:state.x,z:state.z,v:state.speed,yaw:state.yaw,wet,rain,race:race.mode,rank:race.rank,traffic:life.traffic.length})};
hud=window.createHud?.(api);
const atlas=createAtlas(api,pos=>{if(cinema)toggleTour(false);idle=false;resetAt(pos);notice('FAST TRAVEL');started=true});
await stage('CALCULATING REFLECTIONS',.81);
weather(0);sync(0);lighting=createSunStudy(renderer,scene,key,surface,optics,params);takeProbe(true);
expansion?.precompile?.(renderer,camera);
await stage('FINISHING THE STARTING GRID',.97);
let last=performance.now(),wall=last,stable=0;
function frame(now){
 const elapsed=Math.max(0,(now-last)*.001);last=now;
 if(!studio.active)input();else studio.tick(Math.min(elapsed,.065));
 if(params.paused&&!firstPaint&&!dirty){requestAnimationFrame(frame);return}
 dirty=false;
 const dt=params.paused||studio.active?0:Math.min(.065,elapsed);
 if(!firstPaint&&!params.paused&&!studio.active)advance(dt);
 sync(dt);
 renderer.info.reset();
 takeProbe(false);
 lighting.aim(camera,frames,firstPaint||cinema||dt===0);
 surface.render(renderer,camera,display,clock,wet,rain,race.mode==='free'?life.traffic:hybrid);
 lighting.bind(camera,rain);
 cinematic.update(params,display,rain,wet,darkness,globalThis.SHUTO_WORLD?.cover||0);
 rearView();
 effects?.show(true);
 optics.render(scene,camera,(.74+rain*.14)*studio.exposure,studio.active?0:Math.abs(state.speed),clock,.26+.06*rain,!studio.active&&!cinema&&params.cam===3&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')?rain:0);
 effects?.show(false);
 if(studio.active)studio.after();
 if(!firstPaint&&!studio.active&&!params.paused&&elapsed>0){
   samples[samplesCount++%samples.length]=elapsed*1000
 }
 frames++;fcount++;sec+=elapsed;
 if(sec>.7){
  displayFps=Math.round(fcount/sec);sec=fcount=0;
  if(samplesCount>1&&params.fps){
   const times=samples.slice(0,Math.min(samplesCount,samples.length)).sort();
   p99=times[Math.ceil(.99*times.length)-1]
  }
  if(!studio.active&&clock>3&&params.quality===0){
   stable=displayFps<53?Math.min(0,stable)-1:displayFps>71?Math.max(0,stable)+1:0;
   if((stable<=-2&&scale>.71)||(stable>=4&&scale<1)){scale=clamp(scale+(stable<0?-.095:.055),.70,1);stable=0;resize()}
  }
 }
 hud?.draw();
 if(firstPaint){
  firstPaint=false;$('loading').style.opacity=0;setTimeout(()=>$('loading').hidden=true,400);
  last=performance.now();window.sim=api;
  if(url.has('test'))Object.assign(api,{studioControls:studio,layers,train,wyrm,population,tidal,arcology,biome,props,scene,renderer,camera,resetAt,surface,life,city,streets,optics,driver,probeRT,envRT,advance,sync});
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame);
})();

