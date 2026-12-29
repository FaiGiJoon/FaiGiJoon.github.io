
/* Aoba Line | Series 06. The city viaduct and contact wires live in streets.js;
   the Route 1 extension (viaduct, stations, neon 06R trains) is routeLine() below. */
(()=>{
 'use strict';
 const T=THREE;
 const railTop=13.911, lineZ=-180, carPitch=19.66, speed=20;
 // A small local print sheet for backlit glazing, passenger silhouettes and service plates.
 function servicePrint(labels=['AOBA   /   06','光星中央   快速','青葉線   06','臨海   快速'],accent=['#6ffbdf','#e99a47']){
   const cv=document.createElement('canvas');
   cv.width=1536;cv.height=1024;
   const g=cv.getContext('2d',{alpha:false});
   function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
   function oval(x,y,w,h,c){
     g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
   }
   function text(str,x,y,sz,color,limit){
     g.font='900 '+sz+'px Arial, "Liberation Sans", "Noto Sans CJK JP", "Yu Gothic", sans-serif';
     g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(str,x,y,limit)
   }
   let seed=1968;
   function rnd(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
   for(let i=0;i<12;i++){
     g.save();g.translate(i%4*384,Math.floor(i/4)*256);
     g.beginPath();g.rect(0,0,384,256);g.clip();
     const grad=g.createLinearGradient(0,0,0,256);
     grad.addColorStop(0,'#233747');grad.addColorStop(.15,'#a6b7bd');
     grad.addColorStop(.43,i%4===2?'#b4d3d0':'#ffe6b6');
     grad.addColorStop(1,'#7a6961');
     box(0,0,384,256,grad);
     for(let j=0;j<3;j++){
       const x=5+j*128;
       box(x,84,117,105,'#938778');box(x+6,92,105,91,'#534d4e');
       box(x+8,98,101,21,'#ab9377');box(x+8,123,101,47,'#918376')
     }
     box(0,31,384,9,'#fffcd8');box(0,43,384,3,'#fffef5');
     box(0,48,384,6,'#334047');box(0,55,384,3,'#7e9795');
     const tint=['#c97551','#277485','#56689b','#688759'][i%4];
     box(258,80,95,62,tint);
     text(['光星中央','東京','青葉線','桜木'][i%4],305,109,24,'#f2e5ce',87);
     for(let k=0;k<4;k++){
       const x=44+k*97;
       box(x,56,5,41,'#3a4348');
       g.beginPath();g.arc(x+2.5,106,12,0,Math.PI*2);g.strokeStyle='#363f46';g.lineWidth=4;g.stroke()
     }
     if(i%2===1){
       const x=46+Math.floor(rnd()*267);
       box(x,40,7,217,'#566063');box(x+1,40,2,217,'#bcc5c0')
     }
     for(let j=0;j<4;j++){
       const x=32+j*96+rnd()*38;
       box(x-34,197,80,72,'#314454');
       if(rnd()>.7)continue;
       const y=188-rnd()*24;
       oval(x,y,21,23,'#9f705b');
       oval(x-5,y-8,21,22,'#262938');
       oval(x-7,y+46,37,43,['#373744','#294259','#545058'][i%3])
     }
     if(i%3!==1){
       const x=rnd()*255+60,y=86+rnd()*25;
       oval(x,y,24,25,'#875c49');
       oval(x+8,y-5,24,28,'#202734');
       box(x-11,y+15,20,19,'#3c3440');
       oval(x+3,y+77,47,54,'#243344');
       box(x-42,y+79,90,117,'#243344')
     }
     const shade=g.createLinearGradient(0,0,0,256);
     shade.addColorStop(0,'#081a38b9');shade.addColorStop(.2,'#10233d00');shade.addColorStop(.84,'#14293e33');shade.addColorStop(1,'#07101d85');
     box(0,0,384,256,shade);
     g.restore()
   }
   for(let i=0;i<4;i++){
     const x=i*384;
     box(x,768,384,124,'#0e2330');box(x+6,773,372,114,'#193847');
     box(x+6,773,372,5,accent[0]);box(x+6,884,372,3,accent[1]);
     oval(x+50,832,28,31,i%2?'#fbaa4f':'#47ded8');
     text('A',x+50,834,42,'#11243b',39);
     text(labels[i],x+225,834,56,i%2?'#ffd7a1':'#dcfff6',266)
   }
   const texture=new T.CanvasTexture(cv);texture.anisotropy=4;texture.flipY=false;
   texture.name='Aoba | lit saloons';return texture
 }
 function trainMaterial(uniforms){
   const mat=Eden.mat({side:T.FrontSide,envMapIntensity:.93});
   const surface=mat.onBeforeCompile;
   mat.name='Aoba | brushed ceramic and bronze';
   mat.customProgramCacheKey=()=> 'aoba-06';
   mat.onBeforeCompile=(shader,renderer)=>{
     surface(shader,renderer);
     Object.assign(shader.uniforms,uniforms);
     const common='varying vec2 vAobaTile;\nvarying float vAobaRear;\nvarying float vAobaAlong;\n';
     shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vAobaTile=uv;
       vAobaRear=step(0.,instanceMatrix[0].x*(instanceMatrix[3].z+180.));
       vAobaAlong=position.x;
     `);
     shader.fragmentShader=common+'uniform sampler2D aobaPrint;\nuniform float aobaT,aobaRain;\n'+shader.fragmentShader
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
         roughnessFactor*=1.-.18*aobaRain;
       `)
       .replace('#include <lights_physical_fragment>',`
         if(abs(vEdenSurf.z-.923)<.001||abs(vEdenSurf.z-1.667)<.001){
           float k=floor(vAobaTile.x);
           if(k>=12.)k+=2.*vAobaRear;
           vec2 tile=vec2(mod(k,4.)*384.,floor(k/4.)*256.);
           vec2 scale=vec2(380.,k>=12.?120.:252.);
           vec2 uvA=vec2((fract(vAobaTile.x)-.0625)/.875,(vAobaTile.y-.015625)/.96875);
           vec3 px=texture2D(aobaPrint,(tile+2.+uvA*scale)/vec2(1536.,1024.)).rgb;
           diffuseColor.rgb=px*px*.14;
           totalEmissiveRadiance=px*px*(k>=12.?2.02:1.29);
         }
         if(abs(vEdenSurf.z-4.307)<.001&&vAobaRear>.5){
           diffuseColor.rgb=vec3(.71,.013,.001);
           totalEmissiveRadiance=vec3(4.04,.043,.008);
         }
         if(abs(vEdenSurf.z-2.72)<.001){
           float ripple=pow(max(0.,cos(vAobaAlong*.71+aobaT*5.)),12.);
           totalEmissiveRadiance*=.83+.42*ripple;
         }
         #include <lights_physical_fragment>
       `);
   };
   return mat
 }
 /* ------------------------------------------------------------------
    Aoba Line Route 1 extension. An elevated neon line over the left outer
    lane of Route 1, from the Mizuho tunnel to the Sandō approach, built in
    three sections between the tunnels and the river bridge. Deck soffit at
    13 m (traffic passes underneath), piers on the left sidewalk.
    Series 06R: the same Blender cars in a night livery. The livery and the
    tail-lamp state ride in the instance scale (1 + 0.004 n), so one draw call
    per part serves every formation. */
 function neonMaterial(uniforms){
   const mat=Eden.mat({side:T.FrontSide,envMapIntensity:1.05});
   const surface=mat.onBeforeCompile;
   mat.name='Aoba R1 | gunmetal and neon';
   mat.customProgramCacheKey=()=> 'aoba-r1';
   mat.onBeforeCompile=(shader,renderer)=>{
     surface(shader,renderer);
     Object.assign(shader.uniforms,uniforms);
     const common='varying vec2 vAobaTile;\nvarying float vAobaRear;\nvarying float vAobaAlong;\nvarying float vAobaLiv;\n';
     shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vAobaTile=uv;
       vAobaRear=step(1.002,length(instanceMatrix[1].xyz));
       vAobaLiv=floor((length(instanceMatrix[2].xyz)-1.)*250.+.5);
       vAobaAlong=position.x;
     `);
     shader.fragmentShader=common+'uniform sampler2D aobaPrint;\nuniform float aobaT,aobaRain;\n'+shader.fragmentShader
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
         roughnessFactor*=1.-.25*aobaRain;
       `)
       .replace('#include <lights_physical_fragment>',`
         vec3 neonA=vAobaLiv<1.5?vec3(1.,.06,.52):vAobaLiv<2.5?vec3(.04,.85,1.):vAobaLiv<3.5?vec3(.62,.16,1.):vec3(1.,.42,.06);
         vec3 neonB=vAobaLiv<1.5?vec3(.05,.9,1.):vAobaLiv<2.5?vec3(1.,.08,.6):vAobaLiv<3.5?vec3(.1,1.,.75):vec3(1.,.12,.5);
         vec2 fin=vEdenSurf.xy;
         if(abs(fin.x-.83)<.004&&abs(fin.y-.32)<.004)diffuseColor.rgb*=vec3(.34,.33,.43);
         if(abs(fin.x-.46)<.004&&abs(fin.y-.247)<.004)diffuseColor.rgb=vec3(.028,.03,.042);
         if(abs(fin.x-.72)<.004&&abs(fin.y-.23)<.004){diffuseColor.rgb=neonA*.3;totalEmissiveRadiance+=neonA*.55;}
         if(abs(fin.x-.78)<.004&&abs(fin.y-.28)<.004)diffuseColor.rgb=vec3(.42,.44,.52);
         if(abs(vEdenSurf.z-2.4)<.001)totalEmissiveRadiance=neonA*2.6;
         if(abs(vEdenSurf.z-.923)<.001||abs(vEdenSurf.z-1.667)<.001){
           float k=floor(vAobaTile.x);
           if(k>=12.)k+=2.*vAobaRear;
           vec2 tile=vec2(mod(k,4.)*384.,floor(k/4.)*256.);
           vec2 scale=vec2(380.,k>=12.?120.:252.);
           vec2 uvA=vec2((fract(vAobaTile.x)-.0625)/.875,(vAobaTile.y-.015625)/.96875);
           vec3 px=texture2D(aobaPrint,(tile+2.+uvA*scale)/vec2(1536.,1024.)).rgb;
           diffuseColor.rgb=px*px*.12;
           totalEmissiveRadiance=px*px*(k>=12.?2.3:1.35)*mix(vec3(1.),neonB*.5+.6,.35);
         }
         if(abs(vEdenSurf.z-4.307)<.001&&vAobaRear>.5){
           diffuseColor.rgb=vec3(.71,.013,.001);
           totalEmissiveRadiance=vec3(4.04,.043,.008);
         }
         if(abs(vEdenSurf.z-2.72)<.001){
           float ripple=pow(max(0.,cos(vAobaAlong*.45-aobaT*6.)),10.);
           diffuseColor.rgb=neonB*.2;
           totalEmissiveRadiance=neonB*(2.6+2.4*ripple);
         }
         #include <lights_physical_fragment>
       `);
   };
   return mat
 }
 function signAtlas(names){
   const cv=document.createElement('canvas');cv.width=2048;cv.height=2048;
   const g=cv.getContext('2d');
   const JP='"Noto Sans CJK JP","Yu Gothic","Hiragino Sans",Arial,sans-serif';
   g.fillStyle='#000';g.fillRect(0,0,2048,2048);
   const tones=[['#ff2fb4','#19f2e0'],['#19f2e0','#ff2fb4'],['#9d5cff','#19f2e0']];
   names.forEach(([en,jp,line],r)=>{
     const [a,b]=tones[line%3];
     // Horizontal board, 1024 x 160.
     let y=r*160;
     const grad=g.createLinearGradient(0,y,0,y+160);grad.addColorStop(0,'#0a1020');grad.addColorStop(1,'#140a22');
     g.fillStyle=grad;g.fillRect(4,y+4,1016,152);
     g.strokeStyle=a;g.lineWidth=6;g.shadowColor=a;g.shadowBlur=18;g.strokeRect(10,y+10,1004,140);
     g.beginPath();g.arc(86,y+80,50,0,Math.PI*2);g.fillStyle=b;g.shadowColor=b;g.fill();
     g.shadowBlur=0;g.fillStyle='#0a1020';g.font='900 46px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('R1',86,y+82);
     g.shadowColor=a;g.shadowBlur=14;g.fillStyle='#f4fbff';g.textAlign='left';
     g.font='900 74px '+JP;g.fillText(jp,160,y+62,560);
     g.font='700 36px Arial';g.fillStyle=b;g.shadowColor=b;g.fillText(en+'  ·  AOBA LINE',164,y+124,600);
     g.textAlign='right';g.font='900 60px Arial';g.fillStyle=a;g.shadowColor=a;g.fillText(String(r+1).padStart(2,'0'),996,y+84);
     g.shadowBlur=0;
     // Vertical blade, 170 x 1024.
     const bx=1024+(r%6)*170,by=Math.floor(r/6)*1024;
     g.fillStyle='#0c0716';g.fillRect(bx+4,by+4,162,1016);
     g.strokeStyle=a;g.lineWidth=7;g.shadowColor=a;g.shadowBlur=20;g.strokeRect(bx+12,by+12,146,1000);
     g.fillStyle=b;g.shadowColor=b;g.font='900 50px Arial';g.textAlign='center';g.fillText('R1',bx+85,by+70);
     const chars=[...jp].concat(['駅']);
     const size=Math.min(150,800/chars.length);
     g.font='900 '+(size*.92|0)+'px '+JP;g.fillStyle='#ffffff';g.shadowColor=a;g.shadowBlur=24;
     chars.forEach((c,i)=>g.fillText(c,bx+85,by+150+size*(i+.55)));
     g.shadowBlur=0;
   });
   const t=new T.CanvasTexture(cv);t.anisotropy=8;t.name='Aoba R1 | station signs';
   if('colorSpace' in t)t.colorSpace=T.SRGBColorSpace;else t.encoding=T.sRGBEncoding;
   return t
 }
 function routeLine(scene,shared){
   const R=globalThis.SHUTO_ROUTE;
   if(!R||!R.frame)return null;
   const S=R.sections,{max,min,hypot,sqrt,atan2,PI}=Math;
   const sat=x=>max(0,min(1,x)),smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)},lerp=(a,b,k)=>a+(b-a)*k;
   const SOFFIT=13,DECK=14.3,RAIL=14.45,WIRE=RAIL+5.7,PLAT=15.5,PITCH=19.66,NCARS=5,GAUGE=.7175;
   // North-bound runs on the road-side track, so trains glide alongside drivers heading out of the city.
   const TN=-13.15,TS=-16.85;
   const group=new T.Group();group.name='Aoba R1 | Route 1 elevated line';group.userData.routeShared=true;scene.add(group);
   const LINES=[
     {s0:S.tunnel1[1]+70,s1:S.river-155,trains:2,names:[['MIZUHO-GUCHI','瑞穂口'],['SHIN-MIZUHO','新瑞穂'],['KAWABATA','川端']]},
     {s0:S.river+155,s1:S.tunnel2[0]-65,trains:2,names:[['HASHIMOTO','橋本'],['SUGIMACHI','杉町'],['KUMOI-GUCHI','雲居口']]},
     {s0:S.tunnel2[1]+65,s1:S.approach[0]-45,trains:4,names:[['KAGAMI BAY','鏡湾'],['SAKURA-ZAKA','桜坂'],['SHIOKAZE','潮風'],['URAHAMA','浦浜'],['SANDŌ-MAE','参道前']]}
   ].filter(L=>L.s1-L.s0>600);
   const allNames=[];
   LINES.forEach((L,li)=>{
     const n=L.names.length;
     L.stops=L.names.map((nm,i)=>({s:lerp(L.s0+66,L.s1-66,n>1?i/(n-1):.5),sign:allNames.push([nm[0],nm[1],li])-1}));
   });
   /* ---------- paints: [colour, metalness, roughness, emissive] */
   const P=(c,m,r,e=0)=>({c,f:[m,r,e]});
   const deck=P([.1,.11,.13],.1,.78),soffit=P([.055,.062,.078],.05,.85),panel=P([.085,.095,.12],.55,.42),panel2=P([.07,.078,.1],.55,.45),
     rail=P([.5,.53,.56],.9,.25),bed=P([.06,.056,.055],0,.92),pier=P([.1,.11,.125],.05,.8),pierDark=P([.06,.065,.075],.1,.75),
     iron=P([.035,.042,.05],.75,.35),roof=P([.05,.055,.065],.6,.4),plat=P([.15,.16,.18],.05,.7),
     cyan=P([.03,.85,1],0,.5,3.2),magenta=P([1,.06,.55],0,.5,3.2),amber=P([1,.5,.08],0,.4,2.4),white=P([.82,.9,1],0,.5,1.6),
     tactile=P([1,.62,.1],0,.5,.9),roofLit=P([.5,.62,.8],0,.5,.38),glass=P([.06,.22,.28],.3,.08,.35),red=P([1,.04,.03],0,.4,3.4),violet=P([.55,.2,1],0,.5,3);
   /* ---------- geometry builders, batched in 400 m chunks */
   const CH=400,chunks=new Map();
   function chunk(s){
     const k=Math.floor(s/CH);let c=chunks.get(k);
     if(!c){c={k,p:[],n:[],c:[],f:[],i:[],sp:[],su:[],si:[]};chunks.set(k,c)}
     return c
   }
   const frame=s=>R.frame(s,0);
   const at=(f,o,y)=>[f.x-f.fz*o,y,f.z+f.fx*o];
   // Quad a-b-c-d; the winding is flipped if needed so the front face matches the normal.
   function quad(g,a,b,c,d,nx,ny,nz,paint){
     const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];
     if((uy*vz-uz*vy)*nx+(uz*vx-ux*vz)*ny+(ux*vy-uy*vx)*nz<0){const t=b;b=d;d=t}
     const k=g.p.length/3;
     for(const v of [a,b,c,d]){g.p.push(v[0],v[1],v[2]);g.n.push(nx,ny,nz);g.c.push(...paint.c);g.f.push(...paint.f,0)}
     g.i.push(k,k+1,k+2,k,k+2,k+3)
   }
   // Oriented box: centre C, unit axes U,V,W and half sizes.
   function obox(g,C,U,V,W,hu,hv,hw,paint){
     const pt=(a,b,c)=>[0,1,2].map(j=>C[j]+U[j]*a*hu+V[j]*b*hv+W[j]*c*hw);
     for(const sgn of [1,-1]){
       quad(g,pt(sgn,-1,-1),pt(sgn,1,-1),pt(sgn,1,1),pt(sgn,-1,1),U[0]*sgn,U[1]*sgn,U[2]*sgn,paint);
       quad(g,pt(-1,sgn,-1),pt(1,sgn,-1),pt(1,sgn,1),pt(-1,sgn,1),V[0]*sgn,V[1]*sgn,V[2]*sgn,paint);
       quad(g,pt(-1,-1,sgn),pt(1,-1,sgn),pt(1,1,sgn),pt(-1,1,sgn),W[0]*sgn,W[1]*sgn,W[2]*sgn,paint);
     }
   }
   // Box aligned with the route at arc length s: len along, h vertical, w across.
   function box(s,o,y,len,h,w,paint){
     const f=frame(s);
     obox(chunk(s),at(f,o,y),[f.fx,0,f.fz],[0,1,0],[-f.fz,0,f.fx],len/2,h/2,w/2,paint)
   }
   function strut(s,A,B,t,paint){
     const D=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],L=hypot(...D),U=D.map(v=>v/L);
     let W=Math.abs(U[1])>.9?[1,0,0]:[U[2],0,-U[0]];const wl=hypot(...W);W=W.map(v=>v/wl);
     const V=[W[1]*U[2]-W[2]*U[1],W[2]*U[0]-W[0]*U[2],W[0]*U[1]-W[1]*U[0]];
     obox(chunk(s),[(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2],U,V,W,L/2,t/2,t/2,paint)
   }
   // Flat strip across the deck facing up (ny=1) or down (ny=-1), len along s.
   function flat(s,o0,o1,y,len,ny,paint){
     const a=frame(s-len/2),b=frame(s+len/2),g=chunk(s);
     if(ny>0)quad(g,at(a,o0,y),at(a,o1,y),at(b,o1,y),at(b,o0,y),0,1,0,paint);
     else quad(g,at(a,o0,y),at(b,o0,y),at(b,o1,y),at(a,o1,y),0,-1,0,paint);
   }
   // Extrude cross-section edges [o1,y1,o2,y2,no,ny,paint,altPaint] along s.
   function ribbon(s0,s1,edges,step=10){
     if(s1-s0<.5)return;
     const n=Math.max(1,Math.ceil((s1-s0)/step)),ds=(s1-s0)/n;
     let fa=frame(s0);
     for(let k=0;k<n;k++){
       const a=s0+k*ds,fb=frame(a+ds),g=chunk(a);
       for(const e of edges){
         const [o1,y1,o2,y2,no,ny]=e,paint=e[7]&&k%2?e[7]:e[6];
         const nx=-fa.fz*no,nz=fa.fx*no;
         quad(g,at(fa,o1,y1),at(fa,o2,y2),at(fb,o2,y2),at(fb,o1,y1),nx,ny,nz,paint);
       }
       fa=fb;
     }
   }
   // Two-sided sign quads (texture atlas), centre at route point; normal along +-tangent or +o.
   function signQuad(s,o,y,w,h,uv,face){
     const f=frame(s),C=at(f,o,y),g=chunk(s);
     // face: 'back' faces drivers heading north (normal -tangent), 'fwd' the other way, 'road' faces +o.
     const N=face==='back'?[-f.fx,0,-f.fz]:face==='fwd'?[f.fx,0,f.fz]:[-f.fz,0,f.fx];
     const Rv=[N[2],0,-N[0]];          // up x N
     const k=g.sp.length/3;
     for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       g.sp.push(C[0]+Rv[0]*a*w/2,C[1]+b*h/2,C[2]+Rv[2]*a*w/2);
       g.su.push(a<0?uv[0]:uv[2],b<0?uv[1]:uv[3]);
     }
     g.si.push(k,k+1,k+2,k,k+2,k+3);
   }
   const rowUV=r=>[0,1-(r+1)*160/2048,.5,1-r*160/2048];
   const bladeUV=r=>{const u=(1024+(r%6)*170)/2048,v=1-Math.floor(r/6)*.5;return [u+.002,v-.5,u+170/2048-.002,v]};
   /* ---------- cross sections */
   const railsOf=(t,y=DECK)=>{
     const e=[[t-1.15,y+.015,t+1.15,y+.015,0,1,bed]];
     for(const r of [t-GAUGE,t+GAUGE])e.push([r-.04,RAIL,r+.04,RAIL,0,1,rail],[r-.04,y,r-.04,RAIL,-1,0,rail],[r+.04,RAIL,r+.04,y,1,0,rail]);
     return e
   };
   const wires=[];
   for(const t of [TN,TS])wires.push([t-.025,WIRE,t+.025,WIRE,0,-1,iron],[t,WIRE-.025,t,WIRE+.025,1,0,iron],[t-.02,WIRE+.95,t+.02,WIRE+.95,0,-1,iron]);
   const core=[
     [-19.95,13.55,-18.7,SOFFIT,-.4,-.92,deck],[-12.4,SOFFIT,-11.2,13.55,.4,-.92,deck],
     [-18.7,SOFFIT,-12.4,SOFFIT,0,-1,soffit],
     [-18.75,SOFFIT-.012,-18.45,SOFFIT-.012,0,-1,magenta],[-12.65,SOFFIT-.012,-12.35,SOFFIT-.012,0,-1,cyan],
     [-19.65,DECK,-11.5,DECK,0,1,deck],
     ...railsOf(TN),...railsOf(TS),...wires
   ];
   const outerWall=[
     [-19.95,13.55,-19.95,15.3,-1,0,panel,panel2],[-19.95,15.3,-19.65,15.3,0,1,deck],[-19.65,15.3,-19.65,DECK,1,0,deck],
     [-19.975,13.74,-19.975,13.96,-1,0,magenta],[-19.975,15.08,-19.975,15.16,-1,0,violet]
   ];
   const innerWall=[
     [-11.2,14.5,-11.2,13.55,1,0,panel,panel2],[-11.5,14.5,-11.2,14.5,0,1,deck],[-11.5,DECK,-11.5,14.5,-1,0,deck],
     [-11.18,13.92,-11.18,13.7,1,0,cyan],[-11.18,14.44,-11.18,14.36,1,0,magenta]
   ];
   // Station: platforms on both sides (road side 5 m wide over the lanes, outer 1.9 m).
   const stationDeck=[
     [-20.45,13.55,-18.7,SOFFIT,-.3,-.95,deck],[-18.7,SOFFIT,-6.4,SOFFIT,0,-1,soffit],
     [-19.0,SOFFIT-.012,-18.6,SOFFIT-.012,0,-1,magenta],[-7.2,SOFFIT-.012,-6.8,SOFFIT-.012,0,-1,cyan],
     [-18.55,DECK,-11.65,DECK,0,1,deck],...railsOf(TN),...railsOf(TS),...wires,
     // road-side platform
     [-11.65,PLAT,-6.4,PLAT,0,1,plat],[-11.65,PLAT+.01,-11.1,PLAT+.01,0,1,tactile],[-11.65,DECK,-11.65,PLAT,-1,0,deck],
     [-6.4,PLAT,-6.4,SOFFIT,1,0,panel],[-6.38,14.15,-6.38,13.9,1,0,cyan],[-6.38,15.4,-6.38,15.28,1,0,magenta],
     [-6.5,PLAT,-6.5,PLAT+1.1,1,0,glass],[-6.48,PLAT+1.1,-6.48,PLAT+1.16,1,0,cyan],
     // outer platform
     [-20.45,PLAT,-18.55,PLAT,0,1,plat],[-19.1,PLAT+.01,-18.55,PLAT+.01,0,1,tactile],[-18.55,PLAT,-18.55,DECK,1,0,deck],
     [-20.45,13.55,-20.45,PLAT,-1,0,panel],[-20.47,13.75,-20.47,13.97,-1,0,magenta],
     [-20.35,PLAT,-20.35,PLAT+1.1,-1,0,glass],
     // canopies
     [-11.75,19.4,-6.0,19.4,0,1,roof],[-11.75,19.1,-6.0,19.1,0,-1,roofLit,roof],
     [-6.0,19.1,-6.0,19.62,1,0,roof],[-5.98,19.2,-5.98,19.34,1,0,magenta],[-11.75,19.4,-11.75,19.1,-1,0,roof],[-11.77,19.18,-11.77,19.28,-1,0,cyan],
     [-20.6,19.4,-18.4,19.4,0,1,roof],[-20.6,19.1,-18.4,19.1,0,-1,roofLit,roof],[-18.4,19.4,-18.4,19.1,1,0,roof],[-18.38,19.18,-18.38,19.28,1,0,violet]
   ];
   /* ---------- build */
   function pierAt(s,reach){
     box(s,-19.5,.15,2.1,.9,1.8,pierDark);
     box(s,-19.5,6.3,1.15,11.9,1.0,pier);
     box(s,-18.985,6.4,.14,10.2,.03,cyan);
     box(s,-19.5,2.3,1.2,.14,1.06,magenta);
     box(s,-19.5,11.2,1.2,.1,1.06,violet);
     // Hammerhead: deeper over the sidewalk, never below 12.3 m over the lanes.
     box(s,-18.2,11.85,1.6,.9,4.0,pier);
     box(s,(reach-20.2)/2,12.65,1.7,.7,reach+20.2,pier);
     flat(s,-17.5,reach+.4,12.29,.5,-1,white);
     box(s,reach+.04,12.65,.32,.3,.1,amber);
   }
   function mast(s,station){
     const f=frame(s),top=WIRE+1.25,o=-19.8;
     const g=station?PLAT:15.3;
     strut(s,at(f,o,g),at(f,o,top),.2,iron);
     strut(s,at(f,o,WIRE+.95),at(f,-12.3,WIRE+.95),.12,iron);
     for(const t of [TN,TS])strut(s,at(f,t,WIRE+.95),at(f,t,WIRE),.04,iron);
     strut(s,at(f,o,WIRE-.6),at(f,-16,WIRE+.9),.07,iron);
     box(s,o,top+.18,.3,.3,.3,s%90<45?magenta:cyan);
   }
   for(const L of LINES){
     const st=L.stops.map(x=>[x.s-62,x.s+62]);
     const inStation=s=>st.some(([a,b])=>s>=a-1&&s<=b+1);
     // Deck between stations, stations, end walls.
     let a=L.s0;
     for(const [b0,b1] of st){
       if(b0>a){ribbon(a,b0,core);ribbon(a,b0,outerWall);ribbon(a,b0,innerWall)}
       ribbon(max(L.s0,b0),min(L.s1,b1),stationDeck,8);
       a=b1;
     }
     if(L.s1>a){ribbon(a,L.s1,core);ribbon(a,L.s1,outerWall);ribbon(a,L.s1,innerWall)}
     // Crossovers before the terminals (the trains change track there).
     const p0=L.stops[0].s,pN=L.stops[L.stops.length-1].s;
     for(const [c0,c1,from,to] of [[pN-250,pN-150,TN,TS],[p0+150,p0+250,TN,TS]]){
       for(let s=c0;s<c1;s+=4){
         const oa=lerp(from,to,smooth(c0,c1,s)),ob=lerp(from,to,smooth(c0,c1,s+4)),fa=frame(s),fb=frame(s+4),g=chunk(s);
         for(const j of [-GAUGE,GAUGE])quad(g,at(fa,oa+j-.04,RAIL+.004),at(fa,oa+j+.04,RAIL+.004),at(fb,ob+j+.04,RAIL+.004),at(fb,ob+j-.04,RAIL+.004),0,1,0,rail);
       }
     }
     for(const [s,dir] of [[L.s0,1],[L.s1,-1]]){
       box(s+dir*.7,-13.4,14.6,1.4,3.2,14.1,deck);
       box(s+dir*.02,-13.4,14.0,.06,.2,14.0,cyan);
       for(const t of [TN,TS]){
         box(s+dir*3.2,t,14.95,.9,1.0,2.5,iron);
         box(s+dir*2.72,t-.8,15.3,.06,.2,.2,red);box(s+dir*2.72,t+.8,15.3,.06,.2,.2,red);
       }
       box(s+dir*.7,-19.5,6.3,1.6,12.6,1.6,pier);
     }
     // Piers: every 30 m on the line, every 20 m under stations (longer arms).
     for(let s=L.s0+12;s<L.s1-8;){
       const stn=inStation(s);
       pierAt(s,stn?-6.6:-11.4);
       s+=stn?20.6:30;
     }
     for(let s=L.s0+25;s<L.s1-10;s+=45)if(!inStation(s))mast(s,false);
     // Underside rhythm lights and parapet markers.
     for(let s=L.s0+4;s<L.s1-4;s+=7.5){
       const stn=inStation(s);
       flat(s,-18.3,stn?-7.4:-12.6,SOFFIT-.02,.3,-1,(Math.round(s/7.5)%4===0)?magenta:cyan);
       if(!stn&&Math.round(s/7.5)%2===0)box(s,-11.15,14.05,.55,.16,.05,amber);
     }
     // Stations: columns, signs, platform furniture.
     for(const stop of L.stops){
       const sc=stop.s,r=stop.sign;
       for(let s=sc-56;s<=sc+56;s+=12.4){
         const f=frame(s);
         strut(s,at(f,-6.95,PLAT),at(f,-6.95,19.1),.28,iron);
         box(s,-6.78,17.3,.06,3.2,.02,cyan);
         strut(s,at(f,-20.15,PLAT),at(f,-20.15,19.1),.22,iron);
         box(s,-9.2,PLAT+.4,1.8,.08,.5,P([.2,.21,.23],.4,.5));   // benches
         box(s+6,-9.2,19.0,.25,.16,3.6,white);                     // hanging lamps
       }
       for(const d of [-1,1]){
         // Name boards hanging from the canopy, read by drivers on both carriageways.
         const s=sc+d*50;
         signQuad(s,-8.9,18.1,5.2,.81,rowUV(r),'back');signQuad(s+.06,-8.9,18.1,5.2,.81,rowUV(r),'fwd');
         box(s+.03,-8.9,18.1,.05,.95,5.4,iron);
         // Tall blade at each end of the canopy.
         const sb=sc+d*58;
         signQuad(sb,-6.6,24.2,1.5,9,bladeUV(r),'back');signQuad(sb+.06,-6.6,24.2,1.5,9,bladeUV(r),'fwd');
         box(sb+.03,-6.6,24.2,.05,9.2,1.62,iron);
         box(sb+.03,-6.6,19.55,.4,.9,.4,iron);
       }
       // Rooftop billboard facing the road.
       signQuad(sc,-5.95,21.3,24,3.75,rowUV(r),'road');
       box(sc,-6.1,21.3,24.6,4.1,.2,iron);
       box(sc,-5.9,23.25,24.6,.08,.06,magenta);box(sc,-5.9,19.35,24.6,.08,.06,cyan);
       for(const d of [-1,1])box(sc+d*12.2,-6.2,20.6,.2,2.9,.2,iron);
     }
   }
   const signTex=signAtlas(allNames);
   const signMat=new T.MeshBasicMaterial({map:signTex,color:new T.Color(1.45,1.45,1.45),side:T.FrontSide});
   signMat.name='Aoba R1 | station signs';
   const statics=[],eden=Eden.mat();
   for(const c of chunks.values()){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(c.p,3));
     g.setAttribute('normal',new T.Float32BufferAttribute(c.n,3));
     g.setAttribute('color',new T.Float32BufferAttribute(c.c,3));
     g.setAttribute('finish',new T.Float32BufferAttribute(c.f,4));
     g.setIndex(new T.BufferAttribute(new Uint32Array(c.i),1));g.computeBoundingSphere();
     const mesh=new T.Mesh(g,eden);mesh.name='Aoba R1 viaduct '+c.k;mesh.matrixAutoUpdate=false;group.add(mesh);
     const parts=[mesh];
     if(c.sp.length){
       const sg=new T.BufferGeometry();
       sg.setAttribute('position',new T.Float32BufferAttribute(c.sp,3));
       sg.setAttribute('uv',new T.Float32BufferAttribute(c.su,2));
       sg.setIndex(c.si);sg.computeBoundingSphere();
       const sm=new T.Mesh(sg,signMat);sm.name='Aoba R1 signs '+c.k;sm.matrixAutoUpdate=false;group.add(sm);parts.push(sm);
     }
     statics.push({parts,x:g.boundingSphere.center.x,z:g.boundingSphere.center.z,r:g.boundingSphere.radius});
   }
   /* ---------- timetable: stop at every station, cross over and reverse at the termini */
   const ACC=.85,VMAX=23.5;
   const runTime=L=>L>=VMAX*VMAX/ACC?L/VMAX+VMAX/ACC:2*sqrt(L/ACC);
   function runPos(L,t){
     if(L>=VMAX*VMAX/ACC){
       const ta=VMAX/ACC,T=L/VMAX+ta;
       if(t<ta)return .5*ACC*t*t;
       if(t>T-ta)return L-.5*ACC*(T-t)**2;
       return VMAX*t-VMAX*VMAX/(2*ACC);
     }
     const T=2*sqrt(L/ACC);
     return t<T/2?.5*ACC*t*t:L-.5*ACC*(T-t)**2;
   }
   for(const L of LINES){
     const sp=L.stops.map(x=>x.s),ev=[];
     const n=sp.length;
     for(let i=0;i<n-1;i++){ev.push({dwell:i===0?28:16,s:sp[i],dir:1});ev.push({a:sp[i],b:sp[i+1],dir:1})}
     for(let i=n-1;i>0;i--){ev.push({dwell:i===n-1?28:16,s:sp[i],dir:-1});ev.push({a:sp[i],b:sp[i-1],dir:-1})}
     let t=0;for(const e of ev){e.t0=t;e.T=e.dwell||runTime(Math.abs(e.b-e.a));t+=e.T}
     L.cycle=t;L.ev=ev;L.p0=sp[0];L.pN=sp[n-1];
     L.formations=[];
     for(let k=0;k<L.trains;k++)L.formations.push({phase:(k/L.trains+.13*LINES.indexOf(L))*t,livery:1+(k+LINES.indexOf(L))%4});
   }
   function state(L,time,phase,F){
     const t=((time+phase)%L.cycle+L.cycle)%L.cycle;
     let lo=0,hi=L.ev.length-1;
     while(lo<hi){const m=(lo+hi+1)>>1;if(L.ev[m].t0<=t)lo=m;else hi=m-1}
     const e=L.ev[lo],u=t-e.t0;
     if(e.dwell){
       // At a terminus the driver changes ends half-way through the dwell.
       F.s=e.s;F.dir=e.dir;
       if(e.s===L.p0)F.dir=u<e.T/2?-1:1;
       if(e.s===L.pN)F.dir=u<e.T/2?1:-1;
       return F
     }
     const d=Math.abs(e.b-e.a);
     F.s=e.a+e.dir*runPos(d,u);F.dir=e.dir;return F
   }
   function laneO(L,s,dir){
     if(dir>0)return lerp(TN,TS,smooth(L.pN-250,L.pN-150,s));
     return lerp(TS,TN,1-smooth(L.p0+150,L.p0+250,s));
   }
   /* ---------- trains */
   const material=neonMaterial({aobaPrint:{value:servicePrint(['ROUTE 1   /   R1','花街   快速','青葉線   R1','鏡湾   直通'],['#ff2fb4','#19f2e0'])},aobaT:shared.aobaT,aobaRain:shared.aobaRain});
   const layers={};
   for(const [name,capacity] of Object.entries({Cab:8,Coach:12,CabFar:12,CoachFar:18,Bogie:40,Axle:80,Collector:12})){
     const batch=new T.InstancedMesh(Eden.geo('train',name),material,capacity);
     batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
     batch.name='Aoba R1 / '+name;batch.count=0;batch.matrixAutoUpdate=false;batch.frustumCulled=false;
     layers[name]=batch;group.add(batch)
   }
   const draws=Object.values(layers);
   const m=new T.Matrix4(),spin=new T.Matrix4(),sc=new T.Vector3(),base=new T.Matrix4();
   function put(name,mat){const l=layers[name];if(l.count<l.instanceMatrix.count)l.setMatrixAt(l.count++,mat)}
   const tmp={s:0,dir:1};
   function update(dt,time,camera){
     const ex=camera.position.x,ez=camera.position.z;
     for(const c of statics){const v=hypot(c.x-ex,c.z-ez)<c.r+620;for(const p of c.parts)p.visible=v}
     for(const l of draws)l.count=0;
     for(const L of LINES)for(const F of L.formations){
       state(L,time,F.phase,tmp);
       const fc=R.frame(tmp.s,-15),dist=hypot(fc.x-ex,fc.z-ez);
       if(dist>520)continue;
       const dir=tmp.dir;
       for(let i=0;i<NCARS;i++){
         const s=tmp.s+((NCARS-1)/2-i)*PITCH;
         const cab=i===0||i===NCARS-1,orient=i===NCARS-1?-1:1;
         const nA=s+6.81,nB=s-6.81;
         const A=R.frame(nA,laneO(L,nA,dir)),B=R.frame(nB,laneO(L,nB,dir));
         const cx=(A.x+B.x)/2,cz=(A.z+B.z)/2,dd=hypot(cx-ex,cz-ez);
         if(dd>470)continue;
         let fx=A.x-B.x,fz=A.z-B.z;const fl=hypot(fx,fz)||1;fx=fx/fl*orient;fz=fz/fl*orient;
         const yaw=atan2(-fz,fx),near=dd<130;
         const rear=cab&&orient!==dir?1:0;
         const heave=.0052*Math.sin(s*PI/15)+.003*Math.sin(.22*s+time*2);
         base.makeRotationY(yaw);
         m.copy(base);
         if(near)m.multiply(spin.makeRotationX(.0028*Math.sin(.28*s+time*.92)));
         m.scale(sc.set(1,1+rear*.004,1+F.livery*.004));
         m.setPosition(cx,RAIL+heave,cz);
         put((cab?'Cab':'Coach')+(near?'':'Far'),m);
         if((i===1||i===NCARS-2)&&dd<230){
           m.copy(base).scale(sc.set(1,1,1+F.livery*.004)).setPosition(cx+fx*3.11,RAIL,cz+fz*3.11);put('Collector',m);
         }
         if(!near)continue;
         const roll=-tmp.s/.35;
         for(const lx of [-6.81,cab?4.05:6.81]){
           const bx=cx+fx*lx,bz=cz+fz*lx;
           m.copy(base).scale(sc.set(1,1,1+F.livery*.004)).setPosition(bx,RAIL,bz);put('Bogie',m);
           for(const ax of [1.01,-1.01]){
             m.copy(base).multiply(spin.makeRotationZ(roll)).scale(sc.set(1,1,1+F.livery*.004)).setPosition(bx+fx*ax,RAIL+.35,bz+fz*ax);put('Axle',m);
           }
         }
       }
     }
     for(const l of draws){
       l.visible=l.count>0;
       if(l.visible)l.instanceMatrix.needsUpdate=true;
     }
   }
   // Keep the train batches visible until the first update so precompile sees them.
   return {group,update,lines:LINES,state}
 }
 window.createTrain=function(scene){
   const group=new T.Group();group.name='Aoba 06 | rapid service';scene.add(group);
   const uniforms={aobaPrint:{value:servicePrint()},aobaT:{value:0},aobaRain:{value:0}};
   const material=trainMaterial(uniforms),layers={};
   for(const [name,capacity] of Object.entries({Cab:12,Coach:24,CabFar:12,CoachFar:24,Bogie:72,Axle:144,Collector:12,Track:80})){
     const batch=new T.InstancedMesh(Eden.geo('train',name),material,capacity);
     batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
     batch.name='Aoba / '+name;batch.count=0;batch.matrixAutoUpdate=false;
     layers[name]=batch;group.add(batch)
   }
   const draws=Object.values(layers),cars=[];
   let route=null;
   try{route=routeLine(scene,uniforms)}catch(e){console.warn('Aoba R1 line unavailable',e)}
   for(const d of [-1,1])for(let i=-1;i<=1;i++)for(let j=0;j<6;j++){
     cars.push({x0:600*i+d*((2.5-j)*carPitch-(d===-1?206:48)),z:lineZ-1.84*d,
       d,orientation:j===5?-d:d,cab:j===0||j===5,collector:j===1||j===4})
   }
   const m=new T.Matrix4(),spin=new T.Matrix4();
   function place(name,x,y,z,o,roll=0,axle=0){
     const mesh=layers[name];
     m.makeRotationY(o<0?Math.PI:0);
     if(roll)m.multiply(spin.makeRotationX(roll));
     if(axle)m.multiply(spin.makeRotationZ(axle));
     mesh.setMatrixAt(mesh.count++,m.setPosition(x,railTop+y,z))
   }
   // Adjacent six-car formations are separated by exactly 600 metres.
   function nearest(x,z,time){
     let best=Infinity,tx=0,tz=0,dir=1;
     for(const d of [-1,1]){
       const center=d*(speed*time-(d===-1?206:48));
       const sx=center+600*Math.round((x-center)/600),sz=lineZ-d*1.84;
       const d2=(sx-x)**2+(sz-z)**2;
       if(d2<best){best=d2;tx=sx;tz=sz;dir=d}
     }
     return {x:tx,z:tz,dir}
   }
   return {group,nearest,route,update(dt,time,camera,wet){
     uniforms.aobaT.value=time;uniforms.aobaRain.value=wet;
     route?.update(dt,time,camera,wet);
     const eye=camera.position;
     for(const m of draws)m.count=0;
     if(eye.y>7.2&&Math.abs(eye.z-lineZ)<77){
       const i=Math.round(eye.x/3.75);
       for(let k=i-19;k<=i+19;k++)for(const d of [-1,1])
          place('Track',3.75*k,0,lineZ-1.84*d,-d)
     }
     for(const a of cars){
       const {d,z,orientation:o,cab}=a;
       const x=((a.x0+d*time*speed+900)%1800+1800)%1800-900;
       const dist=(x-eye.x)**2+(z-eye.z)**2;
       if(Math.abs(x)>768||dist>335*335)continue;
       const near=dist<123*123;
       // The axles ride the rail. A very small secondary roll and heave move only
       // the suspended passenger compartment, keeping the pickup on its wire.
       const joint=Math.sin(x*Math.PI/15);
       const heave=.0052*joint+.003*Math.sin(.22*x+time*2);
       const roll=near?.0026*Math.sin(.28*x+time*.92):0;
       place((cab?'Cab':'Coach')+(near?'':'Far'),x,heave,z,o,roll);
       if(a.collector&&dist<216*216)place('Collector',x+3.11*o,0,z,o);
       if(!near)continue;
       const rotation=-speed*time/.35*d*o;
       for(let j=0;j<2;j++){
         const center=x+o*(j===0?-6.81:cab?4.05:6.81);
         place('Bogie',center,0,z,o);
         place('Axle',center+1.01,.35,z,o,0,rotation);
         place('Axle',center-1.01,.35,z,o,0,rotation)
       }
     }
     for(const m of draws){
       m.visible=m.count>0;
       if(m.visible){m.computeBoundingSphere();m.instanceMatrix.needsUpdate=true}
     }
   }}
 };
})();

