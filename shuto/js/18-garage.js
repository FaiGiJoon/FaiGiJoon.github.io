
/* Shuto. Packed mesh data from tools/garage.py, authored in metres. */
(function () {
  'use strict';
  let cache;
  // Periodic tangent-space water film. Each droplet's surface normal comes from
  // its spherical cap. A small fraction trail down the slope of the backlight.
  function waterNormals(){
    const T=THREE, size=512, data=new Uint8Array(size*size*4);
    let seed=20517;
    function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
    for(let i=0;i<data.length;i+=4){data[i]=data[i+1]=128;data[i+2]=data[i+3]=255;}
    for(let n=0;n<1050;n++){
      const cx=rnd()*size,cy=rnd()*size,r=.72+3.3*rnd()**3,flow=rnd()<.095;
      const ry=r*(flow?1.23+1.1*rnd():1.02+.27*rnd());
      for(let v=Math.floor(cy-ry);v<=cy+ry;v++)for(let u=Math.floor(cx-r);u<=cx+r;u++){
        const y=(v-cy)/ry,x=(u-cx)/r*(flow?1.09-.39*y:1),d=x*x+y*y;
        if(d>=1)continue;
        const o=(((v+size)%size)*size+(u+size)%size)*4;
        data[o]=Math.round(127.5+127*x);data[o+1]=Math.round(127.5+127*y);
        data[o+2]=Math.round(127.5+127*Math.sqrt(1-d));
      }
    }
    const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;
    texture.magFilter=T.LinearFilter;texture.anisotropy=4;texture.needsUpdate=true;
    return texture;
  }
  function unpack() {
    const T = THREE, b = window.GARAGE;
    const len = new DataView(b.buffer,b.byteOffset,4).getUint32(0,true);
    const header = JSON.parse(new TextDecoder().decode(b.subarray(4,4+len)));
    let offset=4+len;
    const meshes={A:{},B:{},W:{}};
    for (const [kind,key,n,ni] of header.parts) {
      const g=new T.BufferGeometry(), input=new Int16Array(b.buffer,b.byteOffset+offset,6*n);
      const p=new Float32Array(n*3), normal=new Int16Array(n*3), shade=new Uint8Array(n*3);
      for(let i=0;i<n;i++) {
        const y=input[6*i+1]*.0001, x=Math.abs(input[6*i])*.0001, z=input[6*i+2]*.0001;
        // Soft ambient occlusion in wheel wells, sill returns and undertray.
        const ao=kind==='W'? .61+.39*Math.min(1,Math.max(0,(input[6*i]*.0001+.03)*6.1)):
          Math.min(1,.37+Math.max(0,y)*1.01) *
          (Math.abs(z)<1.93 && y<.68 && x<.775 ? .53:1);
        for(let c=0;c<3;c++){
          p[3*i+c]=input[6*i+c]*.0001;
          normal[3*i+c]=input[6*i+3+c];
          shade[3*i+c]=Math.round(255*ao);
        }
      }
      offset+=n*12;
      g.setAttribute('position',new T.BufferAttribute(p,3));
      g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
      g.setAttribute('color',new T.BufferAttribute(shade,3,true));
      if(key==='paint'||key==='pearl'||key==='glass'){
        const uv=new Float32Array(2*n);
        for(let i=0;i<n;i++){
          const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
          uv[i*2]=(key==='glass'?x*(1.84-.84*y):x+.73*y)*.91;
          uv[i*2+1]=((key==='glass'?.07:.49)*y-z)*.91;
        }
        g.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      if(key==='WingView'||key==='RearView'){
        const uv=new Float32Array(2*n),clamp=v=>Math.min(1,Math.max(0,v));
        for(let i=0;i<n;i++){
          const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
          if(key==='WingView'){
            const sign=Math.sign(x),dx=x-sign*.981,dz=z+(kind==='A'?.452:.190);
            uv[i*2]=clamp(.5+(dx*Math.cos(.39)+sign*dz*Math.sin(.39))/.224);
            uv[i*2+1]=clamp(.5+(y-.93)/.092);
          }else{
            uv[i*2]=clamp(.5+(x-.057)/.208);
            uv[i*2+1]=clamp(.5+(y-(kind==='A'?1.064:1.195))/.058);
          }
        }
        g.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      g.setIndex(new T.BufferAttribute(new Uint16Array(b.buffer,b.byteOffset+offset,ni),1));
      offset+=ni*2;
      g.computeBoundingSphere();
      meshes[kind][key]=g;
    }
    return {meshes, wheels:header.wheels, styles:header.styles, water:waterNormals()};
  }
  function plate(index,text){
    const T=THREE,c=document.createElement('canvas'); c.width=512;c.height=256;
    const x=c.getContext('2d');x.fillStyle='#f1eee6';x.fillRect(0,0,512,256);
    x.strokeStyle='#97a4a4';x.lineWidth=8;x.strokeRect(2,2,508,252);
    x.fillStyle='#11362f';x.textAlign='center';x.textBaseline='middle';
    x.font='700 59px "Yu Gothic","Meiryo",sans-serif';
    text=text||(index?['横浜  330','み','66-03']:['品川  301','さ','13-88']);
    x.fillText(text[0],256,52);
    x.font='bold 68px "Yu Gothic","Meiryo",sans-serif';x.fillText(text[1],57,166);
    x.font='700 153px "Arial",sans-serif';x.fillText(text[2],288,175,373);
    x.fillStyle='#6a7274';
    for(const a of [81,431]){x.beginPath();x.arc(a,55,9,0,2*Math.PI);x.fill();}
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const mesh=new T.Mesh(new T.PlaneGeometry(.337,.167),new T.MeshStandardMaterial({
      map:tex,metalness:.16,roughness:.45,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.68
    }));
    mesh.position.set(0,.482,(index?2.24:2.28)+.055);
    mesh.name='Registration';return mesh;
  }
  function dialMarks(index){
    const T=THREE,c=document.createElement('canvas');
    c.width=1024;c.height=384;
    const ctx=c.getContext('2d'),scale=3200;
    ctx.textBaseline='middle';ctx.textAlign='center';
    for(const [cx,r,count,step,units] of [[-.095,.038,5,20,'LOAD'],[0,.055,9,1,'×1000'],[.095,.038,4,80,'km/h']]){
      const x=512+scale*cx,rr=r*scale;
      ctx.font='bold '+(cx?21:29)+'px Arial';
      for(let i=0;i<=count;i++){
        const a=Math.PI+.64-4.43*i/count;
        ctx.fillStyle=cx===0&&i>=8?'#fc7e57':'#d3ecfc';
        ctx.fillText(String(i*step),x+Math.cos(a)*.535*rr,192-Math.sin(a)*.535*rr);
      }
      ctx.fillStyle='#92bfd7';ctx.font='bold '+(cx?18:22)+'px Arial';
      ctx.fillText(units,x,192+rr*.55);
    }
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(.32,.12),new T.MeshBasicMaterial({
      map:texture,transparent:true,opacity:.89,depthWrite:false,alphaTest:.12
    }));
    mesh.name='Dial markings';mesh.position.set(.367,.731+.038*index,-.3645+.149*index);
    return mesh;
  }
  // Low-albedo rear lens scatter. A viewing cone and separate raised lenslets
  // keep the halo attached to the lamp plane, including in a planar reflection.
  function lensBloom(index){
    const T=THREE;
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{power:{value:.74},kai:{value:index}},
      vertexShader:`
       varying vec2 q; varying float gate;
       void main(){
         q=position.xy;
         vec3 V=normalize(cameraPosition-modelMatrix[3].xyz);
         gate=smoothstep(.10,.72,dot(V,modelMatrix[2].xyz));
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
      fragmentShader:`
       uniform float power,kai;
       varying vec2 q; varying float gate;
       void main(){
         float x=abs(q.x), y=q.y;
         float first=exp(-8.4*length(vec2(x-.60,y*1.6)));
         float second=exp(-9.4*length(vec2(x-.787,y*1.4)));
         float flare=exp(-4.9*abs(x-.604)-96.*abs(y-.008));
         float line=exp(-9.*max(0.,x-.72)-24.*abs(y-.035));
         float attenuation=exp(-2.7*abs(y))*(1.-smoothstep(1.03,1.49,x));
         float halo=(.45*first+.26*second+.34*flare+.135*line*(1.-kai))*attenuation;
         gl_FragColor=vec4(1.,.009,.014,gate*power*halo);
       }`
    });
    const m=new T.Mesh(new T.PlaneGeometry(3,1.09),material);
    m.position.set(0,index?.759:.737,index?2.340:2.389);m.name='Rear lens scatter';
    m.renderOrder=25;
    return m;
  }
  function pilotRig(body,steering,column,dy,dz){
    // Lightweight physics tests and older garage-only builds omit Eden.
    if(!window.EDEN_DATA?.driver || !window.Eden)return null;
    const T=THREE,kit=new T.Group(),hands=new T.Group();
    kit.name='Yurei / racing suit';kit.position.set(0,dy,dz);body.add(kit);
    hands.name='Grips';hands.position.set(.369,.706,-.191);kit.add(hands);
    const piece=(name,label,parent=kit)=>{
      const mesh=window.Eden.mesh('driver',name);
      mesh.name=label;mesh.castShadow=true;parent.add(mesh);
      return mesh;
    };
    piece('Suit','Seat harness');
    const helmet=piece('Helmet','Helmet');
    helmet.position.set(.377,.977,.222);
    const baseAxis=new T.Vector3(0,0,-1);
    const rest=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.atan(.27));
    const arms=[-1,1].map(side=>{
      const hand=side===1?'R':'L';
      const glove=piece('Glove'+hand,'Gauntlet '+hand,hands);
      glove.position.set(side*.1538,.057,-.27*.057);
      glove.quaternion.setFromAxisAngle(new T.Vector3(0,0,1),side*.356).premultiply(rest);
      const local=new T.Vector3(.016*side,-.021,.074).applyQuaternion(glove.quaternion).add(glove.position);
      return {local,shoulder:new T.Vector3(.378+side*.165,.773,.218),
        pole:new T.Vector3(.294*side,-1,.24),upper:piece('Upper','Shoulder '+hand),lower:piece('Lower','Sleeve '+hand)};
    });
    const wrist=new T.Vector3(),elbow=new T.Vector3(),axis=new T.Vector3(),dir=new T.Vector3();
    function sleeve(m,p,q){
      m.position.copy(p);dir.subVectors(q,p);
      m.scale.z=dir.length()/.238;
      m.quaternion.setFromUnitVectors(baseAxis,dir.normalize());
    }
    function update(s){
      const steeringAngle=-10.3*(s.steer||0);
      // At large lock the rim slides through the palms. Preserve a reachable
      // grip and the original wheel spin, including beyond one revolution.
      const over=Math.abs(steeringAngle)-.59;
      if(over<=0)hands.quaternion.copy(steering.quaternion);
      else hands.quaternion.setFromAxisAngle(column,Math.sign(steeringAngle)*(.59+.42*Math.tanh(over/.42)));
      for(const arm of arms){
        wrist.copy(arm.local).applyQuaternion(hands.quaternion).add(hands.position);
        axis.subVectors(wrist,arm.shoulder);
        const reach=axis.length();axis.normalize();
        const depth=Math.sqrt(Math.max(.00042,.24*.24-.25*reach*reach));
        elbow.copy(arm.pole).addScaledVector(axis,-axis.dot(arm.pole)).normalize()
          .multiplyScalar(depth).add(arm.shoulder).addScaledVector(axis,.5*reach);
        sleeve(arm.upper,arm.shoulder,elbow);sleeve(arm.lower,elbow,wrist);
      }
      helmet.rotation.set(.04+(s.brake||0)*.04,-.27*(s.steer||0)-.145*(s.angle||0),-.38*(s.roll||0));
    }
    return {helmet,update};
  }
  // ------------------------------------------------------------------------
  // Extra supercars. Each is a body-kit variant of one of the two packed
  // chassis (base 0 Akari R, base 1 Kai GT), so cockpit, driver cam, mirrors,
  // brake lights, exhaust tips and the occupant rig all keep working. Indices
  // match createDriver specs in 06-physics.js. `paint` indexes 27-main paints.
  // livery: stripe [halfWidth, centre x, hex]; lower [split y, hex];
  //   bolt [centre y, amplitude, cycles per m, halfWidth, hex]; pin (neon at split);
  //   neon hex (pinstripe / bolt glow).
  const models=[
    {name:'Akari R',base:0,paint:0},
    {name:'Kai GT',base:1,paint:1},
    {name:'Akari Kuro-Oni',base:0,paint:4,drop:.026,track:.022,rim:0xc9a238,caliper:0xff2a3a,glow:0xff1f4a,
      plate:['品川  777','き','09-66'],kit:{wing:'gt',splitter:1,fences:1,canards:2,skirts:1,diffuser:1},
      livery:{stripe:[.085,.2,0xd0102a],lower:[.2,0x07080b],pin:1,neon:0xff2050}},
    {name:'Kai Raijin',base:1,paint:6,drop:.02,track:.07,rim:0x7a4a22,caliper:0x2ad8ff,glow:0x18e0ff,
      plate:['横浜  808','ら','80-08'],kit:{flares:1,splitter:1,canards:1,skirts:1,diffuser:1},
      livery:{stripe:[.2,0,0x0d0e12],lower:[.27,0x0b0c10],bolt:[.47,.06,2.1,.016,0x101216],neon:0x22e6ff,pin:1}},
    {name:'Akari Hayabusa',base:0,paint:1,drop:.03,track:0,rim:0xe8edf2,caliper:0x2a7bff,glow:0x2aa8ff,
      plate:['品川  360','は','36-00'],kit:{fin:1,splitter:1,skirts:1,diffuser:1,discs:1},
      livery:{stripe:[.07,.17,0x1857e0],neon:0x3ac8ff,pin:1,lower:[.17,0x101826]}},
    {name:'Kai Shiden',base:1,paint:7,drop:.012,track:.03,rim:0x1b1c22,caliper:0xffc23a,glow:0xa040ff,
      plate:['横浜  500','し','50-50'],kit:{wing:'deck',splitter:1,canards:1,skirts:1},
      livery:{lower:[.36,0x0a0a0f],pin:1,neon:0xffb63a}}
  ];
  const kitCache={};
  const shapeOf=pts=>{const s=new THREE.Shape();pts.forEach(([u,v],i)=>i?s.lineTo(u,v):s.moveTo(u,v));s.closePath();return s;};
  // Extruded plate. 'zy' = vertical (shape u->z, v->y, depth along x centred on c),
  // 'zx' = horizontal (u->z, v->x, depth along y centred on c). Proper rotations only.
  function slab(pts,depth,plane,c,bevel=.005){
    const T=THREE,g=new T.ExtrudeGeometry(shapeOf(pts),{depth,steps:1,curveSegments:3,
      bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    const V=(x,y,z)=>new T.Vector3(x,y,z);
    if(plane==='zy'){g.applyMatrix4(new T.Matrix4().makeBasis(V(0,0,1),V(0,1,0),V(-1,0,0)));g.translate(c+depth/2,0,0);}
    else{g.applyMatrix4(new T.Matrix4().makeBasis(V(0,0,1),V(1,0,0),V(0,1,0)));g.translate(0,c-depth/2,0);}
    return g;
  }
  // Inverted (downforce) cambered aerofoil, leading edge forward (-z).
  function aerofoil(z0,y0,chord,thick,aoa){
    const pts=[],up=[],lo=[];
    for(let i=0;i<=10;i++){
      const x=(1-Math.cos(Math.PI*i/10))/2,t=5*thick*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4);
      const camber=-.05*Math.sin(Math.PI*x);
      up.push([x,camber+t]);lo.push([x,camber-t]);
    }
    for(const p of up)pts.push(p);for(const p of lo.reverse().slice(1,-1))pts.push(p);
    const c=Math.cos(aoa),s=Math.sin(aoa);
    return pts.map(([x,y])=>[z0+chord*(x*c-y*s),y0+chord*(x*s+y*c)]);
  }
  function mirrorX(pts){return pts.map(([u,v])=>[u,-v]);}
  function merge(list,name){
    const T=THREE,geos=list.map(g=>g.index?g.toNonIndexed():g);
    let n=0;for(const g of geos)n+=g.attributes.position.count;
    const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),C=new Float32Array(n*3);
    let o=0;
    for(const g of geos){
      const a=g.attributes;P.set(a.position.array,o*3);N.set(a.normal.array,o*3);
      if(a.uv)U.set(a.uv.array,o*2);
      o+=a.position.count;g.dispose();
    }
    // Same soft height AO as the packed body.
    for(let i=0;i<n;i++)C[3*i]=C[3*i+1]=C[3*i+2]=Math.min(1,.5+.62*Math.max(0,P[3*i+1]));
    const g=new T.BufferGeometry();g.name=name;
    g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));
    g.setAttribute('uv',new T.BufferAttribute(U,2));g.setAttribute('color',new T.BufferAttribute(C,3));
    g.computeBoundingSphere();return g;
  }
  // Built once per model and shared by every instance (never disposed).
  function kitFor(index){
    if(kitCache[index])return kitCache[index];
    const T=THREE,m=models[index],k=m.kit||{},B=m.base,carbon=[],paint=[],neon=[];
    const side=B?.95:1.0;
    if(k.splitter){
      carbon.push(slab([[-2.14,-1.0],[-2.39,-.97],[-2.45,-.62],[-2.47,0],[-2.45,.62],[-2.39,.97],[-2.14,1.0]],.02,'zx',.078));
    }
    if(k.fences)for(const x of [-.975,.975])carbon.push(slab([[-2.43,.075],[-2.16,.075],[-2.16,.21],[-2.33,.19]],.014,'zy',x));
    if(k.canards)for(const [y,dz] of [[B?.43:.31,0],[B?.54:.42,.07]].slice(0,k.canards))for(const sx of [1,-1]){
      const pts=[[-2.24+dz,.70],[-2.31+dz,.84],[-2.09+dz,1.05],[-1.99+dz,1.02],[-2.03+dz,.84]];
      carbon.push(slab(sx>0?pts:mirrorX(pts),.012,'zx',y,.003));
    }
    if(k.skirts)for(const sx of [1,-1]){
      carbon.push(slab([[-1.0,.062],[1.0,.062],[1.0,.15],[.9,.2],[-.9,.2],[-1.0,.15]],.05,'zy',sx*side));
      neon.push(slab([[-.9,.05],[.9,.05],[.9,.058],[-.9,.058]],.03,'zy',sx*side,0));
    }
    if(k.diffuser)for(const x of [-.43,-.15,.15,.43])
      carbon.push(slab([[1.98,.075],[2.44,.075],[2.44,.12],[2.24,.27],[1.98,.27]],.014,'zy',x,.003));
    if(k.wing==='gt'){
      carbon.push(slab(aerofoil(2.02,1.40,.38,.12,.12),1.96,'zy',0,.004));
      carbon.push(slab(aerofoil(2.33,1.47,.15,.1,.5),1.94,'zy',0,.003));
      for(const x of [-.995,.995])carbon.push(slab([[1.95,1.29],[2.52,1.26],[2.56,1.54],[2.31,1.58],[2.0,1.48]],.014,'zy',x));
      for(const x of [-.4,.4])carbon.push(slab([[1.98,1.03],[2.17,1.03],[2.12,1.22],[2.22,1.36],[2.35,1.45],[2.31,1.5],[2.17,1.46],[2.04,1.33],[1.99,1.18]],.022,'zy',x));
    }
    if(k.wing==='deck'){
      carbon.push(slab(aerofoil(2.03,1.25,.32,.12,.1),1.72,'zy',0,.004));
      carbon.push(slab(aerofoil(2.29,1.30,.12,.1,.45),1.7,'zy',0,.003));
      for(const x of [-.87,.87])carbon.push(slab([[1.98,1.15],[2.42,1.13],[2.44,1.36],[2.05,1.32]],.012,'zy',x));
      for(const x of [-.32,.32])carbon.push(slab([[2.05,.98],[2.24,.98],[2.22,1.24],[2.11,1.24]],.02,'zy',x));
    }
    if(k.fin){
      carbon.push(slab([[.55,1.12],[.55,1.185],[2.12,1.265],[2.18,1.07],[1.9,1.04],[1.7,.8],[1.4,.9],[1.0,1.02]],.014,'zy',0,.003));
    }
    if(k.flares){
      const [wx,,wz]=[.825+(m.track||0),0,1.32];
      for(const z of [-wz,wz])for(const sx of [1,-1]){
        const g=new T.TorusGeometry(.43,.052,6,20,Math.PI+.36);
        g.rotateZ(-.18);g.scale(1,1,2.3);g.rotateY(Math.PI/2);g.translate(sx*(wx+.15),.35,z);
        paint.push(g);
      }
    }
    return kitCache[index]={
      carbon:carbon.length?merge(carbon,'kit/carbon'):null,
      paint:paint.length?merge(paint,'kit/paint'):null,
      neon:neon.length?merge(neon,'kit/neon'):null
    };
  }
  let glowTexture,discTexture;
  function canvasTex(size,draw){
    const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  }
  // Ground underglow: soft rounded rectangle, additive, on the root (stays on the road).
  function underglow(hex){
    const T=THREE;
    glowTexture=glowTexture||canvasTex(128,(g,s)=>{
      const img=g.createImageData(s,s);
      for(let y=0;y<s;y++)for(let x=0;x<s;x++){
        const u=Math.abs(x/(s-1)*2-1),v=Math.abs(y/(s-1)*2-1);
        const d=Math.max(0,Math.hypot(Math.max(0,u-.55)/.45,Math.max(0,v-.72)/.28));
        const a=Math.max(0,1-d)**2*(1-.35*Math.max(0,1-Math.hypot(u,v*.6)*1.6));
        const o=4*(y*s+x);img.data[o]=img.data[o+1]=img.data[o+2]=255;img.data[o+3]=Math.round(255*a);
      }
      g.putImageData(img,0,0);
    });
    const mat=new T.MeshBasicMaterial({map:glowTexture,color:hex,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const mesh=new T.Mesh(new T.PlaneGeometry(2.9,5.3).rotateX(-Math.PI/2),mat);
    mesh.position.set(0,.022,0);mesh.renderOrder=20;mesh.name='Underglow';
    return mesh;
  }
  // Aero disc wheel covers (Hayabusa). Printed vents make the spin readable.
  function discMaterial(){
    discTexture=discTexture||canvasTex(256,(g,s)=>{
      const c=s/2;g.fillStyle='#e9eef3';g.fillRect(0,0,s,s);
      g.strokeStyle='#9aa6b2';g.lineWidth=5;g.beginPath();g.arc(c,c,c*.93,0,7);g.stroke();
      g.fillStyle='#1b2230';for(let i=0;i<5;i++){const a=i*Math.PI*.4;g.beginPath();g.ellipse(c+Math.cos(a)*c*.62,c+Math.sin(a)*c*.62,c*.17,c*.07,a,0,7);g.fill();}
      g.fillStyle='#1857e0';g.beginPath();g.arc(c,c,c*.36,0,7);g.fill();
      g.fillStyle='#e9eef3';g.font='900 '+(s*.15|0)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('隼',c,c+2);
      g.strokeStyle='#3ac8ff';g.lineWidth=4;g.beginPath();g.arc(c,c,c*.8,-.6,.9);g.stroke();
    });
    return new THREE.MeshStandardMaterial({map:discTexture,metalness:.35,roughness:.28,envMapIntensity:1.1});
  }
  // Position-based livery on the paint shader. One program shared by every
  // liveried car (colours are uniforms); 27-main chains its probe patch after it.
  function applyLivery(material,L){
    const T=THREE,C=h=>new T.Color(h??0);
    const u={
      livA:{value:C(L.stripe?.[2])},livB:{value:C(L.lower?.[1])},livC:{value:C(L.bolt?.[4])},
      livNeon:{value:C(L.neon).multiplyScalar(2.6)},
      livS:{value:new T.Vector4(L.stripe?.[0]||0,L.stripe?.[1]||0,L.lower?.[0]??.25,L.bolt?.[1]||0)},
      livK:{value:new T.Vector4(L.stripe?1:0,L.lower?1:0,L.bolt?1:0,L.pin?1:0)},
      livZ:{value:new T.Vector4(L.bolt?.[0]||0,L.bolt?.[2]||1,L.bolt?.[3]||0,.0065)}
    };
    material.userData.livery=u;
    material.customProgramCacheKey=()=>'shuto-livery';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,u);
      shader.vertexShader='varying vec3 vLivP;\nvarying vec3 vLivN;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vLivP=position; vLivN=normal;');
      shader.fragmentShader=`uniform vec3 livA,livB,livC,livNeon;uniform vec4 livS,livK,livZ;
varying vec3 vLivP;varying vec3 vLivN;
float livBand(float d,float w){return 1.-smoothstep(w-.004,w+.004,d);}
`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec3 livN=normalize(vLivN+vec3(0.,1e-4,0.));float livSide=smoothstep(.45,.72,abs(livN.x));
  float livStripe=livK.x*(1.-livSide)*livBand(abs(abs(vLivP.x)-livS.y),livS.x);
  float livLow=livK.y*(1.-smoothstep(livS.z-.003,livS.z+.003,vLivP.y));
  float livTri=abs(fract(vLivP.z*livZ.y)-.5)*4.-1.;
  float livD=abs(vLivP.y-livZ.x-livS.w*livTri);
  float livBolt=livK.z*livSide*livBand(livD,livZ.z);
  float livRim=livK.z*livSide*(livBand(livD,livZ.z+.008)-livBand(livD,livZ.z));
  float livPin=livK.w*livSide*livBand(abs(vLivP.y-livS.z-.011),livZ.w);
  diffuseColor.rgb=mix(diffuseColor.rgb,livB*vColor,livLow);
  diffuseColor.rgb=mix(diffuseColor.rgb,livA*vColor,livStripe);
  diffuseColor.rgb=mix(diffuseColor.rgb,livC*vColor,livBolt);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(roughnessFactor,.4,livLow*.8);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n  totalEmissiveRadiance+=livNeon*(livPin+livRim);');
    };
    return u;
  }
  window.createCar=function createCar(index=0,paintHex){
    const T=THREE; if(!cache)cache=unpack();
    // index selects a model; geometry, cockpit and lamps come from its base chassis.
    const model=models[index|0]||models[0];
    index=model.base;
    const root=new T.Group(),body=new T.Group(),chassis=new T.Group(),materials={};
    root.name=model.name; root.add(chassis); chassis.add(body);body.position.y=-.385-(model.drop||0);
    const {meshes,styles,wheels,water}=cache;
    function fill(where,geos,caliper){
      for(const key in geos){
        if(!materials[key]){
          const [hex,metalness,roughness,power]=styles[key],base=parseInt(hex,16);
          const options={color:base, roughness,metalness,vertexColors:true,side:T.DoubleSide,
            emissive:power?base:0,emissiveIntensity:power,envMapIntensity:1.03};
          if(key==='paint'||key==='pearl'){
            options.clearcoat=.91;options.clearcoatRoughness=.077;options.envMapIntensity=1.32;
            options.color=paintHex==null?base:paintHex;options.clearcoatNormalMap=water;
            materials[key]=new T.MeshPhysicalMaterial(options);
          }else{
            if(key==='glass'){
              options.envMapIntensity=2.04;options.normalMap=water;
              options.transparent=true;options.opacity=.828;options.depthWrite=true;
            }
            if(key==='Cabin satin'||key==='Nappa'||key==='Ultrasuede')options.envMapIntensity=.26;
            materials[key]=new T.MeshStandardMaterial(options);
          }
          materials[key].name=key;
        }
        const m=new T.Mesh(geos[key],materials[key]);m.name=key;m.castShadow=true;
        (key==='caliper'?caliper:where).add(m);
      }
    }
    const halo=lensBloom(index);
    fill(body,index?meshes.B:meshes.A);body.add(plate(index,model.plate),dialMarks(index),halo);
    // Rigid pivots keep the packed buffers shared by the player and rivals.
    const dy=index*.038,dz=index*.149;
    function pivot(name,x,y,z,labels){
      const p=new T.Group();p.name=name;p.position.set(x,y+dy,z+dz);
      for(const label of labels){
        const m=body.getObjectByName(label);
        if(m){m.position.sub(p.position);p.add(m);}
      }
      body.add(p);return p;
    }
    const steering=pivot('Steering hub',.369,.706,-.191,['Wheel leather','Wheel insert','Wheel marker']);
    const column=new T.Vector3(0,.27,1).normalize();
    const occupant=pilotRig(body,steering,column,dy,dz);
    const tach=pivot('Engine rpm',.367,.731,-.361,['Tachometer']);
    const speedo=pivot('Road speed',.462,.731,-.361,['Speedometer']);
    const boost=pivot('Load',.272,.731,-.361,['Boost']);
    const axles=wheels[index].map(([x,y,z],i)=>{
      const steer=new T.Group(),spin=new T.Group();
      steer.position.set(x,y,z);steer.scale.x=i%2===0?-1:1;steer.add(spin);root.add(steer);
      fill(spin,meshes.W,steer);
      return {steer,spin,y};
    });
    const paint=materials[index?'pearl':'paint'];
    // ---- Supercar variant dressing (models 2+). Cars 0 and 1 skip all of this.
    let glow=null,neonMat=null,pulse=0;
    if(model.kit){
      const kit=kitFor(models.indexOf(model));
      if(model.livery)applyLivery(paint,model.livery);
      const add=(g,mat,name)=>{if(!g)return;const m=new T.Mesh(g,mat);m.name=name;m.castShadow=true;body.add(m);};
      add(kit.carbon,materials.carbon,'Kit carbon');
      add(kit.paint,paint,'Kit bodywork');
      if(kit.neon){
        neonMat=materials._neon=new T.MeshBasicMaterial({color:new T.Color(model.glow).multiplyScalar(3.2)});
        add(kit.neon,neonMat,'Kit neon');
      }
      glow=underglow(model.glow);materials._glow=glow.material;root.add(glow);
      if(model.rim){
        materials._rim=materials.rim.clone();materials._rim.color.setHex(model.rim);
        materials._rim.roughness=Math.min(materials._rim.roughness,.32);
      }
      if(model.caliper&&materials.caliper){const c=materials.caliper;c.color.setHex(model.caliper);if(c.emissiveIntensity>0)c.emissive.setHex(model.caliper);}
      if(model.kit.discs)materials._disc=discMaterial();
      for(const a of axles){
        if(model.track)a.steer.position.x+=Math.sign(a.steer.position.x)*model.track;
        a.spin.traverse(o=>{if(o.isMesh&&o.name==='rim'&&materials._rim)o.material=materials._rim;});
        if(materials._disc){
          if(!kitCache.disc)kitCache.disc=new T.CylinderGeometry(.262,.262,.012,32).rotateZ(-Math.PI/2).translate(.152,0,0);
          const d=new T.Mesh(kitCache.disc,materials._disc);d.name='Aero disc';d.castShadow=true;a.spin.add(d);
        }
      }
    }
    function update(dt,s,wet=.8){
      steering.quaternion.setFromAxisAngle(column,-10.3*(s.steer||0));
      occupant?.update(s);
      tach.rotation.z=-4.43*Math.min(1,Math.max(0,s.rpm||0)/9000);
      speedo.rotation.z=-4.43*Math.min(1,Math.abs(s.speed||0)*3.6/320);
      boost.rotation.z=-4.43*Math.min(1,Math.max(0,s.load||0));
      materials.glass.normalScale.setScalar(.84*wet);
      paint.clearcoatNormalScale.setScalar(.59*wet);
      chassis.position.y=.385+(s.heave||0);chassis.rotation.x=s.pitch||0;chassis.rotation.z=s.roll||0;
      for(let i=0;i<4;i++){
        const {steer,spin,y}=axles[i];
        steer.position.y=y+(s.wheels && s.wheels[i]||0);
        if(i<2)steer.rotation.y=-(s.steer||0);
        const v=(s.speed||0)+(i>1?(s.wheelspin||0)*9:0);
        spin.rotation.x=(spin.rotation.x-dt*v/.348)%(2*Math.PI);
      }
      const b=s.brake||0;
      const rev=Math.min(1,(s.rpm||((s.speed||0)*95+975))/8300);
      halo.material.uniforms.power.value=(.61+.38*wet)*(1.+b*1.4);
      if(materials.Ignition){
        materials.Ignition.emissiveIntensity=.69+rev*(1.33+(s.load||0)*4.7)+((s.shift||0)>.02?2.1:0);
        materials.Flux.emissiveIntensity=1.96+rev*1.28;
      }
      if(glow){
        pulse+=dt;
        glow.material.opacity=(.5+.32*wet)*(.9+.1*Math.sin(pulse*2.3))*(1-.5*Math.min(1,Math.abs(s.heave||0)*9));
        neonMat?.color.setHex(model.glow).multiplyScalar(2.6+.8*rev+.4*Math.sin(pulse*3.1));
      }
      materials.chmsl.emissiveIntensity=.44+b*8;
      materials.red.emissiveIntensity=4.7+b*5.3;
      materials.lens.emissiveIntensity=.19+b*1.08;
    }
    update(0,{});
    function dispose(){
      halo.geometry.dispose();halo.material.dispose();glow?.geometry.dispose();
      Object.values(materials).forEach(m=>m.dispose());
      for(const label of ['Registration','Dial markings']){
        const p=body.getObjectByName(label);p.material.map.dispose();p.material.dispose();p.geometry.dispose();
      }
    }
    return {root,update,paint,dispose,helmet:occupant?.helmet,model,base:index};
  };
  window.createCar.models=models;
})();


