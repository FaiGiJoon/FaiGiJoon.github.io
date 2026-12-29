// Exhaust: throttle flames, overrun / upshift backfires, sparks, tip glow and
// heat haze on the player's car. Self-contained: waits for window.sim and
// re-attaches whenever the player switches car. No lights (they would force a
// recompile of every material), no per-frame allocations.
(function(){
'use strict';
const T=THREE;
// Tip centres [x,y,z,radius] in body space, measured from the emissive
// 'Ignition' tip meshes. Used when runtime detection fails.
const TABLE={
  'Akari R':[[-.794,.249,2.304,.056],[-.625,.249,2.340,.056],[.625,.249,2.340,.056],[.794,.249,2.304,.056]],
  'Kai GT':[[-.681,.264,2.289,.069],[.681,.264,2.289,.069]]
};
// Kit variants share their base chassis' tips (detect() normally finds them anyway).
TABLE['Akari Kuro-Oni']=TABLE['Akari Hayabusa']=TABLE['Akari R'];
TABLE['Kai Raijin']=TABLE['Kai Shiden']=TABLE['Kai GT'];
const REDLINE={'Akari R':8400,'Kai GT':7700,'Akari Kuro-Oni':9050,'Kai Raijin':7950,'Akari Hayabusa':8350,'Kai Shiden':7450};
const MAX_PIPES=4,SPARKS=56;
const rand=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};

// ---------------------------------------------------------------- textures
function canvasTexture(size,draw){
  const c=document.createElement('canvas');c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const t=new T.CanvasTexture(c);t.needsUpdate=true;return t;
}
const glowTex=canvasTexture(64,(g,s)=>{
  const r=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(255,255,255,.62)');
  r.addColorStop(.45,'rgba(255,255,255,.17)');r.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=r;g.fillRect(0,0,s,s);
});
// A ragged fireball: many soft lobes, hot core. Greyscale-ish warm so the
// sprite colour can push it orange or yellow.
const fireTex=canvasTexture(128,(g,s)=>{
  g.globalCompositeOperation='lighter';
  const lobe=(x,y,r,col,a)=>{
    const q=g.createRadialGradient(x,y,0,x,y,r);
    q.addColorStop(0,`rgba(${col},${a})`);q.addColorStop(.55,`rgba(${col},${a*.35})`);q.addColorStop(1,`rgba(${col},0)`);
    g.fillStyle=q;g.fillRect(0,0,s,s);
  };
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<26;i++){
    const a=rnd()*6.283,d=Math.pow(rnd(),.7)*s*.27;
    lobe(s/2+Math.cos(a)*d,s/2+Math.sin(a)*d*.85,s*(.09+rnd()*.13),'255,120,40',.32);
  }
  for(let i=0;i<10;i++){
    const a=rnd()*6.283,d=rnd()*s*.12;
    lobe(s/2+Math.cos(a)*d,s/2+Math.sin(a)*d,s*(.07+rnd()*.08),'255,210,140',.4);
  }
  lobe(s/2,s/2,s*.16,'255,250,235',.9);
});

// ---------------------------------------------------------------- shaders
const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
const time={value:0};
// Flame body: a lathe teardrop along +Z (rear). Soft view-dependent edges,
// noise-scrolled tongues, colour ramp from blue base to orange/red tip.
function flameMaterial(core){
  return new T.ShaderMaterial({
    name:core?'Exhaust flame core':'Exhaust flame',
    uniforms:{time,intensity:{value:0},rich:{value:0},seed:{value:Math.random()*40}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      uniform float time,seed;
      varying float vT,vEdge,vA;
      void main(){
        vec3 p=position;vT=uv.y;vA=uv.x*6.2831;
        float t=uv.y,s=time+seed;
        p.x+=(sin(t*8.-s*41.)*.16+sin(t*4.7-s*27.+seed)*.2)*t*t;
        p.y+=(cos(t*7.3-s*36.)*.14+sin(t*3.1-s*19.)*.12)*t*t+.18*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vEdge=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:NOISE+`
      uniform float time,intensity,rich,seed;
      varying float vT,vEdge,vA;
      void main(){
        float s=time+seed;
        float n=.55*vnoise(vec2(vT*5.-s*29.,cos(vA)*1.7+seed))+.45*vnoise(vec2(vT*9.-s*47.,sin(vA)*2.3+3.1));
        float tip=1.-smoothstep(.25+.45*n,1.,vT);
        float base=smoothstep(0.,.07,vT);
        float soft=pow(vEdge,${core?'1.8':'1.25'});
        ${core?`
        vec3 col=mix(vec3(.35,.55,2.4),vec3(2.2,1.9,1.5),smoothstep(.05,.6,vT));
        col=mix(col,vec3(2.6,1.6,.7),rich);
        float a=intensity*soft*tip*base*(.7+.6*n);`:`
        vec3 lean=mix(vec3(.2,.34,1.7),vec3(1.55,1.0,.5),smoothstep(.1,.32,vT));
        lean=mix(lean,vec3(1.6,.48,.08),smoothstep(.3,.66,vT));
        lean=mix(lean,vec3(.55,.08,.02),smoothstep(.62,1.,vT));
        vec3 fat=mix(vec3(2.,1.1,.4),vec3(1.7,.42,.06),smoothstep(.0,.45,vT));
        fat=mix(fat,vec3(.6,.1,.02),smoothstep(.55,1.,vT));
        vec3 col=mix(lean,fat,rich);
        float a=intensity*soft*tip*base*(.35+1.05*n*n+.25*n);`}
        gl_FragColor=vec4(col,clamp(a,0.,4.));
      }`
  });
}
// Heat haze: camera-facing plume behind the tips with rising, rippling streaks.
const hazeMaterial=()=>new T.ShaderMaterial({
  name:'Exhaust heat haze',
  uniforms:{time,amount:{value:0},size:{value:new T.Vector2(.9,.55)}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  vertexShader:`
    uniform vec2 size;varying vec2 vUv;
    void main(){vUv=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*size;gl_Position=projectionMatrix*c;}`,
  fragmentShader:NOISE+`
    uniform float time,amount;varying vec2 vUv;
    void main(){
      vec2 q=vec2(vUv.x*5.,vUv.y*2.4-time*2.6);
      float w=vnoise(q+vec2(vnoise(q*1.7+time*1.3)*1.6,0.));
      float rip=pow(.5+.5*sin(w*15.+vUv.y*9.-time*11.),3.);
      float m=smoothstep(0.,.35,vUv.x)*smoothstep(1.,.65,vUv.x)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.35,vUv.y);
      gl_FragColor=vec4(vec3(1.,.62,.38),amount*m*(.25+rip));
    }`
});
const sparkMaterial=new T.ShaderMaterial({
  name:'Exhaust sparks',
  uniforms:{scale:{value:400}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  vertexShader:`
    attribute float life;uniform float scale;varying float vL;
    void main(){
      vL=life;vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_PointSize=life>0.?clamp(projectionMatrix[1][1]*scale*(.018+.022*life)/max(.2,-mv.z),1.6,10.):0.;
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader:`
    varying float vL;
    void main(){
      if(vL<=0.)discard;
      vec2 c=gl_PointCoord-.5;float a=exp(-dot(c,c)*18.);
      vec3 col=mix(vec3(1.6,.28,.04),vec3(2.6,1.9,1.1),vL*vL);
      gl_FragColor=vec4(col,a*min(1.,vL*2.5));
    }`
});

// ---------------------------------------------------------------- rig
const flameGeo=(()=>{
  const pts=[];
  for(let i=0;i<=14;i++){
    const t=i/14,r=Math.pow(1-t,.75)*(1+.5*Math.sin(Math.PI*Math.min(1,t*1.25)));
    pts.push(new T.Vector2(Math.max(r,.0001),t));
  }
  const g=new T.LatheGeometry(pts,14);g.rotateX(Math.PI/2);return g;
})();
const hazeGeo=new T.PlaneGeometry(1,1);
const groundGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);

const frame=new T.Group();frame.name='Exhaust';          // mirrors the chassis
const bodySpace=new T.Group();frame.add(bodySpace);       // mirrors the body offset
const rigs=[];
for(let i=0;i<MAX_PIPES;i++){
  const mOuter=flameMaterial(false),mCore=flameMaterial(true);
  const outer=new T.Mesh(flameGeo,mOuter),core=new T.Mesh(flameGeo,mCore);
  const mGlow=new T.SpriteMaterial({map:glowTex,color:0xff8a3a,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false,fog:false});
  const mBurst=new T.SpriteMaterial({map:fireTex,color:0xffffff,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false,fog:false});
  const glow=new T.Sprite(mGlow),burst=new T.Sprite(mBurst);
  for(const o of [outer,core,glow,burst]){o.renderOrder=26;o.castShadow=o.receiveShadow=false;bodySpace.add(o);}
  rigs.push({outer,core,glow,burst,mOuter,mCore,mGlow,mBurst,x:0,y:0,z:0,r:.06,
    pop:0,delay:-1,pend:0,spit:1,spitT:0,flick:1});
}
const hazes=[0,1].map(()=>{const m=new T.Mesh(hazeGeo,hazeMaterial());m.renderOrder=25;m.frustumCulled=false;bodySpace.add(m);return m;});
const groundMat=new T.MeshBasicMaterial({map:glowTex,color:0xff7a30,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
  toneMapped:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const ground=new T.Mesh(groundGeo,groundMat);ground.renderOrder=24;ground.name='Exhaust ground glow';

const sparkPos=new Float32Array(SPARKS*3),sparkVel=new Float32Array(SPARKS*3),sparkLife=new Float32Array(SPARKS),sparkRate=new Float32Array(SPARKS);
const sparkGeo=new T.BufferGeometry();
const posAttr=new T.BufferAttribute(sparkPos,3).setUsage(T.DynamicDrawUsage);
const lifeAttr=new T.BufferAttribute(sparkLife,1).setUsage(T.DynamicDrawUsage);
sparkGeo.setAttribute('position',posAttr);sparkGeo.setAttribute('life',lifeAttr);
sparkGeo.boundingSphere=new T.Sphere(new T.Vector3(0,.5,6),12);
const sparks=new T.Points(sparkGeo,sparkMaterial);sparks.frustumCulled=false;sparks.renderOrder=27;bodySpace.add(sparks);
let sparkNext=0,sparksAlive=0;

// ---------------------------------------------------------------- attach
let car=null,chassis=null,body=null,pipes=0,redline=8400,warm=0;
const tmpM=new T.Matrix4(),tmpV=new T.Vector3();
function detect(root){
  const mesh=root.getObjectByName('Ignition');
  if(!body||!mesh||!mesh.geometry||!mesh.geometry.attributes.position)return null;
  root.updateMatrixWorld(true);
  tmpM.copy(body.matrixWorld).invert().multiply(mesh.matrixWorld);
  const pos=mesh.geometry.attributes.position,sides=[[],[]];
  for(let i=0;i<pos.count;i++){
    tmpV.fromBufferAttribute(pos,i).applyMatrix4(tmpM);
    if(tmpV.y<.6&&tmpV.z>1)sides[tmpV.x<0?0:1].push([Math.abs(tmpV.x),tmpV.x,tmpV.y,tmpV.z]);
  }
  const out=[];
  for(const side of sides){
    side.sort((a,b)=>a[0]-b[0]);
    let start=0;
    for(let i=1;i<=side.length;i++){
      if(i<side.length&&side[i][0]-side[i-1][0]<.025)continue;
      const c=side.slice(start,i);start=i;
      if(c.length<6)continue;
      let x0=9,x1=-9,y0=9,y1=-9,z1=-9;
      for(const v of c){x0=Math.min(x0,v[1]);x1=Math.max(x1,v[1]);y0=Math.min(y0,v[2]);y1=Math.max(y1,v[2]);z1=Math.max(z1,v[3]);}
      out.push([(x0+x1)/2,(y0+y1)/2,z1,(y1-y0)/2]);
    }
  }
  if(!out.length||out.length>MAX_PIPES||out.some(p=>p[3]<.02||p[3]>.16))return null;
  return out.sort((a,b)=>a[0]-b[0]);
}
function attach(next){
  car=next;const root=car.root;
  chassis=root.children[0]||null;body=chassis&&chassis.children[0]||null;
  let list=null;
  try{list=detect(root);}catch(e){list=null;}
  if(!list)list=TABLE[root.name]||null;
  if(!list){ // last resort: low on the rear face of the bounding box
    const box=new T.Box3().setFromObject(root),w=(box.max.x-box.min.x)*.27;
    list=[[-w,.25,box.max.z-.04,.055],[w,.25,box.max.z-.04,.055]];
  }
  pipes=list.length;redline=REDLINE[root.name]||8000;
  rigs.forEach((r,i)=>{
    const p=list[i];r.outer.visible=r.core.visible=r.glow.visible=r.burst.visible=!!p;
    if(!p)return;
    [r.x,r.y,r.z,r.r]=p;r.z+=.01;
    r.outer.position.set(r.x,r.y,r.z-.02);r.core.position.set(r.x,r.y,r.z-.02);
    r.glow.position.set(r.x,r.y,r.z+.03);
    r.pop=0;r.delay=-1;
  });
  // haze: one plume per side, centred on that side's tips
  for(let s=0;s<2;s++){
    let n=0,x=0,y=0,z=0;
    for(let i=0;i<pipes;i++)if((rigs[i].x<0)===(s===0)){n++;x+=rigs[i].x;y+=rigs[i].y;z=Math.max(z,rigs[i].z);}
    hazes[s].visible=n>0;
    if(n)hazes[s].position.set(x/n,y/n+.16,z+.5);
  }
  let zMax=0;for(let i=0;i<pipes;i++)zMax=Math.max(zMax,rigs[i].z);
  ground.position.set(0,.025,zMax+.12);ground.scale.set(2.1,1,1.1);
  if(body)bodySpace.position.copy(body.position);else bodySpace.position.set(0,0,0);
  root.add(frame);root.add(ground);
  sparkLife.fill(0);lifeAttr.needsUpdate=true;sparksAlive=0;
  flame=heat=0;crackleN=0;
  warm=3; // render everything once so shader programs compile now, not at the first pop
}

// ---------------------------------------------------------------- events
let flame=0,heat=0,lastGear=1,lastRpm=0,gasPeak=0,crackleN=0,last=0;
const crackleT=new Float32Array(8),crackleS=new Float32Array(8);
function pop(strength,sparky){
  for(let i=0;i<pipes;i++){
    const r=rigs[i];
    r.delay=rand(0,.035);r.pend=Math.max(r.pend,strength*rand(.65,1));
    if(sparky)r.pend=-r.pend; // negative pending: spark this one
  }
}
function crackle(count,strength){
  crackleN=0;let t=rand(.03,.09);
  for(let i=0;i<count&&i<8;i++){crackleT[i]=t;crackleS[i]=strength*(i?rand(.35,.85):1);crackleN++;t+=rand(.07,.22);}
}
function spawnSparks(r,n,speed){
  for(let k=0;k<n;k++){
    const i=sparkNext;sparkNext=(sparkNext+1)%SPARKS;
    sparkPos[i*3]=r.x+rand(-.02,.02);sparkPos[i*3+1]=r.y+rand(-.02,.02);sparkPos[i*3+2]=r.z+.03;
    sparkVel[i*3]=rand(-1.6,1.6)+(r.x>0?.6:-.6);sparkVel[i*3+1]=rand(-.2,2.2);sparkVel[i*3+2]=rand(3,9)+Math.max(0,speed)*.15;
    sparkLife[i]=1;sparkRate[i]=1/rand(.22,.5);
  }
  sparksAlive=1;
}

// ---------------------------------------------------------------- update
const glowColor=new T.Color(),burstColor=new T.Color();
function update(dt,sim){
  const s=sim.state,c=sim.controls||{},gas=clamp(+c.gas||0,0,1);
  const rpm=+s.rpm||0,n=rpm/redline,gear=s.gear|0,speed=+s.speed||0,load=clamp(+s.load||0,0,1);
  time.value=(time.value+dt)%1000;

  // shifts
  if(gear>lastGear&&lastGear>=1){
    if(lastRpm/redline>.74&&gas>.45)pop(.75+.35*smooth(.8,.97,lastRpm/redline),lastRpm/redline>.86);
  }else if(gear<lastGear&&gear>=1&&gas<.3&&n>.5&&Math.random()<.6)pop(.4+.3*Math.random(),false);
  lastGear=gear;lastRpm=rpm;
  // throttle lift at high revs: overrun crackle
  gasPeak=Math.max(gasPeak-dt*2.2,gas);
  if(gasPeak>.6&&gas<.22&&n>.6&&gear>=1){crackle(2+(Math.random()*4|0),.55+.45*smooth(.6,.95,n));gasPeak=0;}
  if(gas>.5)crackleN=0;
  for(let i=0;i<crackleN;i++){
    crackleT[i]-=dt;
    if(crackleT[i]<=0){pop(crackleS[i],crackleS[i]>.8&&Math.random()<.5);crackleT[i]=crackleT[--crackleN];crackleS[i]=crackleS[crackleN];i--;}
  }
  // throttle flame: full gas near the limiter, also on launch revs
  const want=smooth(.6,1,gas)*smooth(.7,.93,n)*(s.shift>0?.25:1)*(gear<0?0:1);
  flame+=(want-flame)*(1-Math.exp(-dt*(want>flame?22:9)));
  heat+=(Math.min(1,load*n*1.3+flame)-heat)*(1-Math.exp(-dt*(load*n>heat?.6:.3)));

  let popSum=0,popMax=0;
  for(let i=0;i<pipes;i++){
    const r=rigs[i];
    if(r.delay>=0){
      r.delay-=dt;
      if(r.delay<0){
        const st=Math.abs(r.pend);r.pop=Math.max(r.pop,st);
        if(r.pend<0)spawnSparks(r,3+(Math.random()*4|0),speed);
        r.pend=0;r.flick=rand(.8,1.25);r.mBurst.rotation=rand(0,6.283);
      }
    }
    r.pop*=Math.exp(-dt/.065);if(r.pop<.004)r.pop=0;
    r.spitT-=dt;if(r.spitT<=0){r.spitT=rand(.025,.07);r.spit=Math.random()<.18?rand(.15,.4):rand(.65,1.15);}
    popSum+=r.pop;popMax=Math.max(popMax,r.pop);
  }
  const rich=popSum>0?clamp(popMax*1.6/(popMax*1.6+flame+.001),0,1):0;
  const w=warm>0;if(warm>0)warm--;

  for(let i=0;i<pipes;i++){
    const r=rigs[i],f=flame*r.spit,p=r.pop,lvl=f+p;
    const on=w||lvl>.015;
    r.outer.visible=r.core.visible=on;
    if(on){
      const jitter=rand(.82,1.18);
      const len=(.16+.34*f)*jitter+p*(.45+.35*r.flick)*rand(.9,1.1);
      r.outer.scale.set(r.r*(1.1+.25*f+.9*p),r.r*(1.1+.25*f+.9*p),Math.max(.001,len));
      r.outer.rotation.z=rand(0,6.283);
      r.mOuter.uniforms.intensity.value=w?0:Math.min(2.2,.9*f+1.5*p);
      r.mOuter.uniforms.rich.value=rich;
      r.core.scale.set(r.r*(.62+.2*p),r.r*(.62+.2*p),Math.max(.001,len*(.5-.12*rich)));
      r.core.rotation.z=rand(0,6.283);
      r.mCore.uniforms.intensity.value=w?0:Math.min(2.5,f+1.1*p);
      r.mCore.uniforms.rich.value=rich;
    }
    const b=p>.03||w;r.burst.visible=b;
    if(b){
      const sc=r.r*(3.4+5.5*p)*r.flick;
      r.burst.scale.set(sc*1.15,sc,1);
      r.burst.position.set(r.x,r.y+.01,r.z+.06+.16*p);
      burstColor.setRGB(2.*p,.9*p*p+.3*p,.12*p*p);
      r.mBurst.color.copy(w?burstColor.setRGB(0,0,0):burstColor);
      r.mBurst.opacity=Math.min(1,p*1.6);
    }
    const g=heat*.07+f*.3+p*.95;
    r.glow.visible=w||g>.02;
    if(r.glow.visible){
      const sg=r.r*(2.6+1.6*f+5*p);
      r.glow.scale.set(sg,sg,1);
      glowColor.setRGB(1.5*g,(.42+.2*f)*g,(.12+.45*f*(1-rich))*g);
      r.mGlow.color.copy(glowColor);
    }
  }
  // light spill on the road and bumper underside
  const gl=Math.min(.9,flame*.1+popMax*.45);
  ground.visible=w||gl>.02;
  if(ground.visible)groundMat.color.setRGB(1*gl,.42*gl,.14*gl).multiplyScalar(w?0:1);
  // heat haze builds with sustained load
  const ha=heat*.05+flame*.05+popMax*.04;
  for(let i=0;i<2;i++){
    const m=hazes[i].material;m.uniforms.amount.value=w?0:ha;m.visible=w||ha>.004;
  }
  // sparks
  if(sparksAlive){
    let alive=0;const k=1-Math.exp(-dt*4.5),air=Math.max(0,speed);
    for(let i=0;i<SPARKS;i++){
      if(sparkLife[i]<=0)continue;
      sparkLife[i]-=dt*sparkRate[i];
      if(sparkLife[i]<=0){sparkLife[i]=0;continue;}
      alive++;const j=i*3;
      sparkVel[j]+=-sparkVel[j]*k;sparkVel[j+2]+=(air-sparkVel[j+2])*k;sparkVel[j+1]-=9.8*dt;
      sparkPos[j]+=sparkVel[j]*dt;sparkPos[j+1]+=sparkVel[j+1]*dt;sparkPos[j+2]+=sparkVel[j+2]*dt;
      if(sparkPos[j+1]<.02&&sparkVel[j+1]<0){sparkPos[j+1]=.02;sparkVel[j+1]*=-.35;sparkVel[j]*=.7;}
    }
    sparksAlive=alive;posAttr.needsUpdate=true;lifeAttr.needsUpdate=true;
  }
  sparks.visible=w||sparksAlive>0;
  sparkMaterial.uniforms.scale.value=.5*innerHeight*Math.min(2,devicePixelRatio||1);
}
function follow(){
  if(!chassis)return;
  frame.position.copy(chassis.position);frame.quaternion.copy(chassis.quaternion);
}

// ---------------------------------------------------------------- loop
function tick(now){
  requestAnimationFrame(tick);
  const sim=window.sim;if(!sim)return;
  let next;try{next=sim.car;}catch(e){return;}
  if(!next||!next.root)return;
  if(next!==car||frame.parent!==next.root)attach(next);
  const dt=last?Math.min(.05,Math.max(0,(now-last)*.001)):0;last=now;
  follow();
  if(sim.params&&sim.params.paused||sim.studio)return;
  update(dt,sim);
}
requestAnimationFrame(tick);
})();
