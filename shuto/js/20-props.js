
/* Sazanami municipal kit | baked Blender meshes, instanced in ranges */
window.createProps=function(scene,streets){
 const T=THREE,group=new T.Group(),batches=[];
 group.name='Sazanami / storm control';scene.add(group);
 const pi=Math.PI;
 const batch=(key,range)=>{
   const slots=[];let mesh;
   const add=(s,x,z,y=.15,stretch=1)=>{
    const p=s.x+s.X*x-s.Z*z,q=s.z+s.Z*x+s.X*z;
    // Same as -face*pi/2 on the grid; also right for Route 1 sections at any angle.
    const mat=new T.Matrix4().makeRotationY(-Math.atan2(s.Z,s.X));
    if(stretch!==1)mat.scale(new T.Vector3(1,1,stretch));
    slots.push([p,q,mat.setPosition(p,y,q)]);
   };
   batches.push({seal(){mesh=Eden.instances('props',key,slots.length);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh)},populate(x,z){
    let j=0;
    for(let i=0;i<slots.length;i++){
     const a=slots[i];if((x-a[0])**2+(z-a[1])**2>range*range)continue;
     mesh.setMatrixAt(j++,a[2]);
    }
    mesh.count=j;mesh.visible=j>0;mesh.instanceMatrix.needsUpdate=true
   }});return add;
 };
 const mast=batch('Mast',187),shroud=batch('Detail',49),rail=batch('Rail',108),rim=batch('Rim',38),pump=batch('Pump',68),lock=batch('Lock',240);
 for(const s of streets.sections){
   for(let j=-1;j<=1;j++){
    mast(s,-10.48,j*36);shroud(s,-10.48,j*36)
   }
   for(const [a,b] of [[-42,-37],[-31,-14],[2,18],[25,34]]){
    const n=Math.round((b-a)/4),l=(b-a)/n;
    for(let i=0;i<n;i++){
     const z=a+l*(i+.5);rail(s,-10.23,z,.15,l/4);rim(s,-10.23,z,.15,l/4)
    }
   }
   if(s.idx!==3)pump(s,-10.69,-3.72);
 }
 for(let k=-5;k<=5;k++)for(let i=0;i<4;i++){
  const X=[1,0,-1,0][i],Z=[0,1,0,-1][i];
  if(i===2&&k===0)continue; // the north end of the x=0 street is Route 1
  for(let d of [-5,5])lock({x:0,z:0,X,Z,face:i},k*120+d,635.2,0);
 }
 for(const b of batches)b.seal();
 let lastX=Infinity,lastZ=Infinity;
 return {group,update(dt,time,camera){
   const {x,z}=camera.position;
   if(Math.abs(x-lastX)+Math.abs(z-lastZ)>1.7){lastX=x;lastZ=z;for(const b of batches)b.populate(x,z)}
 }};
}

