import * as T from './assets/three.js'

const tau=Math.PI*2
const iron=[.104,.126,.139,1],silver=[.59,.66,.68,1],steel=[.29,.34,.36,1]
const black=[.035,.051,.056,1],stone=[.32,.37,.38,0],dark=[.142,.18,.19,0]
const red=[1,.104,.052,2],beacon=[1,.135,.066,3],ivory=[.85,.88,.86,2]
const cube=new T.BoxGeometry()
const temp=new T.Object3D(),v=new T.Vector3(),normal=new T.Matrix3()
let seed=141
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
// Static geometry shares a single draw call per rigid assembly.
function batch(parent,material){
  const vertices=[],normals=[],finish=[],indices=[]
  function add(shape,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    const base=vertices.length/3,attr=shape.attributes
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz,'ZXY')
    temp.scale.set(sx,sy,sz);temp.updateMatrix()
    normal.getNormalMatrix(temp.matrix)
    for(let i=0;i<attr.position.count;i++){
      v.fromBufferAttribute(attr.position,i).applyMatrix4(temp.matrix)
      vertices.push(v.x,v.y,v.z)
      v.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal)
      normals.push(v.x,v.y,v.z)
      finish.push(...color)
    }
    if(shape.index)for(const i of shape.index.array)indices.push(i+base)
    else for(let j=0;j<attr.position.count;j++)indices.push(base+j)
  }
  function box(x,y,z,w,h,d,c,rz=0,rx=0,ry=0){add(cube,c,x,y,z,rx,ry,rz,w,h,d)}
  function drum(x,y,z,r,depth,c,n=64){
    add(new T.CylinderGeometry(r,r,depth,n),c,x,y,z,Math.PI/2)
  }
  function arc(x,y,z,r,width,depth,color,start=0,len=tau,n=128,bevel=.014){
    const b=Math.min(bevel,width*.32,depth*.34),a=r-width,d=depth*.5
    const points=[[r-b,d],[a+b,d],[a,d-b],[a,-d+b],[a+b,-d],[r-b,-d],[r,-d+b],[r,d-b],[r-b,d]]
    const profile=points.map(([u,f])=>new T.Vector2(u,f))
    add(new T.LatheGeometry(profile,n,start,len),color,x,y,z,Math.PI/2)
  }
  function wire(points,r,c=black){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    add(new T.TubeGeometry(curve,Math.max(6,points.length*5),r,5,false),c)
  }
  function finishMesh(){
    const geo=new T.BufferGeometry()
    geo.setIndex(indices)
    for(const [name,data,size] of [['position',vertices,3],['normal',normals,3],['finish',finish,4]])
      geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
    const result=new T.Mesh(geo,material)
    parent.add(result)
    return result
  }
  return {add,box,drum,arc,wire,finishMesh}
}
export function stationModel(material){
  const group=new T.Group()
  group.rotation.y=.27
  const {box,wire,drum,add,finishMesh}=batch(group,material)
  const slate=[.12,.13,.18,0],pine=[.022,.028,.05,0]
  const oxide=[.71,.155,.087,1],warm=[1,.52,.205,2]
  const floor=(x,z)=>{
    const d=Math.hypot((x+.05)*.83,z*1.38)
    const cliffs=.22*hill(x*2.7,z*2.2)+.066*hill(x*10,z*6)
    return 1.98-Math.max(0,d-.77)*.51+Math.min(1,d*.9)*cliffs
  }
  // An uneven granite shoreline with a shallow shelf under the station.
  const rock=new T.DodecahedronGeometry(1),tree=new T.ConeGeometry(1,1,6)
  const coast=new T.PlaneGeometry(16,10,170,100).rotateX(-Math.PI/2)
  const pos=coast.attributes.position
  for(let i=0;i<pos.count;i++)pos.setY(i,floor(pos.getX(i),pos.getZ(i)))
  coast.computeVertexNormals()
  add(coast,slate)
  for(let i=0;i<480;i++){
    const a=rand()*tau,d=1+rand()*5.4,x=1.18*Math.cos(a)*d,z=.72*Math.sin(a)*d
    const y=floor(x,z),r=.033+rand()**3*.49
    if(y<-.3)continue
    add(rock,rand()<.4?iron:slate,x,y-r*.36,z,.1+rand()*.31,rand(),.21,r*1.4,r*.86,r)
  }
  function fir(x,y,z,size){
    box(x,y+size*.43,z,.021*size,size,.021*size,pine)
    for(let j=0;j<4;j++){
      const r=size*(.18-j*.032)
      add(tree,pine,x,y+size*(.32+j*.18),z,0,x,.035*Math.sin(x*3),r,size*.45,r)
    }
  }
  for(let i=0;i<570;i++){
    const x=(rand()-.5)*12,z=(rand()-.5)*6.8,y=floor(x,z)
    if(y<.03||Math.abs(x)<1.47||rand()<.21+.19*Math.sin(x*3))continue
    fir(x,y-.07,z,.21+rand()**2*.87)
  }
  // Steel truss. Alternate bands, intermediate X bracing and maintenance landings.
  const rod=new T.CylinderGeometry(1,1,1,6)
  const axis=new T.Vector3(0,1,0),quat=new T.Quaternion(),angles=new T.Euler(0,0,0,'ZXY')
  function beam(a,b,w,c){
    const vector=new T.Vector3().subVectors(b,a),length=vector.length()
    angles.setFromQuaternion(quat.setFromUnitVectors(axis,vector.normalize()),'ZXY')
    add(rod,c,(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,angles.x,angles.y,angles.z,w,length,w)
  }
  const corner=(k,j)=>{
    const r=.125+.61*(1-j/12)**1.5
    return new T.Vector3((k===0||k===3?-1:1)*r,2.52+j*.589,(k<2?-1:1)*r)
  }
  for(let j=0;j<12;j++){
    const c=j%4<2?oxide:steel
    for(let k=0;k<4;k++){
      const m=(k+1)%4,a=corner(k,j),b=corner(m,j),u=corner(k,j+1),v=corner(m,j+1)
      beam(a,u,.029-j*.0007,c);beam(a,b,.021,c)
      beam(a,v,.013,c)
      if(j<9)beam(b,u,.012,c)
      if(j===0)box(a.x,2.21,a.z,.28,.66,.28,iron)
    }
    if([3,7,10].includes(j)){
      const {x:r,y}=corner(1,j),s=r+.164
      box(0,y,0,s*2,.056,s*2,iron)
      for(const f of [-1,1]){
        for(const z of [-s,0,s])box(z,y+.107,s*f,.018,.23,.018,steel)
        box(0,y+.224,s*f,2*s,.02,.02,steel)
        box(s*f,y+.224,0,.02,.02,2*s,steel)
      }
    }
  }
  for(let i=0;i<48;i++)box(0,2.56+i*.145,.072,.16,.012,.02,steel)
  for(const s of [-1,1]){
    box(s*.074,6.03,.072,.016,7.1,.018,iron)
    for(const j of [6,10]){
      const x=s*(j===10?4.8:3.47),y=floor(x,.15)
      wire([[x,y,.15],[x*.53,1.8+j*.253,.14],[s*.165,2.53+j*.589,0]],.009,iron)
      box(x,y,.15,.13,.25,.13,steel)
    }
  }
  for(const [s,y] of [[1,8.48],[-1,7.34],[1,6.64]]){
    box(s*.34,y,0,.57,.036,.048,iron)
    box(s*.589,y,0,.074,.69,.095,steel)
    box(s*.59,y+.32,0,.078,.024,.1,ivory)
  }
  for(const [s,y,r] of [[-1,5.25,.236],[1,4.7,.177]]){
    box(.47*s,y,.21,.6,.05,.06,iron)
    drum(s*.72,y,.27,r,.2,steel,28)
    drum(s*.72,y,.378,r*.89,.021,iron,28)
  }
  box(0,9.61,0,.37,.09,.37,steel)
  box(0,10.06,0,.066,.94,.068,iron)
  box(0,10.67,0,.028,.45,.028,black)
  box(0,10.51,0,.096,.11,.096,beacon)
  // Low relay shelter, corrugated siding, panes of warm glass and power lines.
  box(0,1.89,0,2.94,.37,1.91,dark)
  box(0,2.319,0,2.54,.571,1.81,iron)
  box(0,2.622,0,2.71,.083,1.955,black)
  for(let j=0;j<48;j++)box(j*.053-1.25,2.337,.91,.016,.54,.016,steel)
  for(let j=0;j<7;j++){
    const x=j*.167-.9
    box(x,2.36,.94,.168,.267,.04,black)
    box(x,2.36,.97,.125,.177,.024,j===5?steel:warm)
  }
  box(.756,2.352,.932,.36,.52,.06,black)
  box(.756,2.431,.971,.24,.14,.026,warm)
  for(const s of [-1,1]){
    let prev=[s*1.21,2.63,.69]
    for(let i=1;i<=5;i++){
      const x=s*(1.15+i*.93),y=floor(x,.69)+.8
      box(x,y-.54,.69,.036,1.1,.04,black)
      box(x,y-.07,.69,.23,.035,.038,black)
      const next=[x,y,.69]
      wire([prev,[(prev[0]+x)/2,(prev[1]+y)/2-.13,.69],next],.009,iron)
      prev=next
    }
  }
  finishMesh()
  const halo=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{power:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float power;void main(){float d=length(v);
      float a=exp(-d*11.)+exp(-d*35.)*1.4;
      gl_FragColor=vec4(1.,.112,.031,a*power);}`
  }))
  halo.position.set(.03,10.51,.069)
  group.add(halo)
  return {group,halo}
}

function hill(x,z){
  let y=0,amp=1
  for(let i=0;i<6;i++){
    y+=amp*(Math.sin(.79*x)*Math.cos(.91*z)+.46*Math.cos(z*.75+.89*x+1.12))
    const next=1.68*x-1.42*z
    z=x*1.42+z*1.68+3.1;x=next+7.13;amp*=.46
  }
  return y
}
export function landscape(mat){
  const group=new T.Group()
  // The ridge falls away below sea level along its perimeter.
  const rawHeight=(x,z)=>{
    const rim=Math.max(0,(z-6)/17,(Math.abs(x)-13)/18,(-z-25)/13)
    const crags=hill(x*.36,z*.22)+.38*hill(x*.87,z*.59)
    const falloff=20*Math.pow(Math.max(0,rim+.136*crags*Math.min(1,rim*2)),1.42)
    const lip=T.MathUtils.smoothstep(z,3.8,7.2)
    return 3.2-lip*1.1-falloff+Math.min(1,rim*2.7)*crags*.94+.49*hill(.48*x,.56*z)+.27*Math.cos(x-.4)+.59*Math.sin(z*.45)+
    Math.max(0,Math.abs(x)-5)*.11+Math.max(0,-z-4)*(.16+.075*hill(x*.36,z*.5))
  }
  const height=(x,z)=>{
    const d=Math.hypot((x+3.1)*.86,z-3.48)
    const u=x+3.1,v=z-3.48
    const footprint=Math.max(Math.abs(.863*u+.506*v)-.096,Math.abs(.863*v-.506*u)-.08)
    const crust=T.MathUtils.smoothstep(footprint,-.008,.03)
    const shelf=4.26+.0018*hill(x*11,z*11)+.002*hill(x*23,z*17)
      +crust*(.003*hill(x*52,z*54)+.0035)+.004*Math.exp(-((footprint-.01)**2)/.00023)
    const windward=Math.max(0,z-3.48)
    return T.MathUtils.lerp(shelf,rawHeight(x,z),T.MathUtils.smoothstep(d,.21,1.82+windward*.42))
  }
  group.userData.height=height
  const ground=new T.PlaneGeometry(70,66,254,232)
  ground.rotateX(-Math.PI/2);ground.translate(0,0,-8)
  const p=ground.attributes.position
  const colors=[]
  for(let i=0;i<p.count;i++){
    // Concentrate vertices around the 20 cm tape recorder.
    const warp=t=>t*(.042+.958*T.MathUtils.smoothstep(Math.abs(t),0,3.8))
    const x=warp(p.getX(i)+3.1)-3.1,z=warp(p.getZ(i)-3.48)+3.48
    p.setX(i,x);p.setZ(i,z)
    p.setY(i,height(x,z));colors.push(.79,.84,.91,-1)
  }
  // Match the cable to the actual triangulated surface, including the coarse
  // triangles beyond the footprint. A sample of the height function alone
  // would miss those linear spans between vertices.
  const row=ground.parameters.widthSegments+1
  function interval(value,count,get){
    let lo=0,hi=count
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(get(mid)<value)lo=mid
      else hi=mid
    }
    return [lo,(value-get(lo))/(get(hi)-get(lo))]
  }
  group.userData.surface=(x,z)=>{
    const [col,a]=interval(x,row-1,i=>p.getX(i))
    const [line,b]=interval(z,ground.parameters.heightSegments,i=>p.getZ(i*row))
    const k=col+row*line
    if(a+b<1)return (1-a-b)*p.getY(k)+a*p.getY(k+1)+b*p.getY(k+row)
    return (a+b-1)*p.getY(k+row+1)+(1-a)*p.getY(k+row)+(1-b)*p.getY(k+1)
  }
  ground.computeVertexNormals()
  ground.setAttribute('finish',new T.Float32BufferAttribute(colors,4))
  group.add(new T.Mesh(ground,mat))
  const b=batch(group,mat)
  const flags=[]
  for(const [x,z,len] of [[-4.9,3.8,1.14],[-6.12,2.2,.92],[5.72,-1.2,.89],[4.83,2.85,1.45],[3.3,4.14,.86],[-7.28,-1.28,1.28]]){
    const y=height(x,z)+len
    b.box(x,y-len*.5-.25,z,.037,len+.6,.037,iron)
    for(let i=0;i<3;i++)b.box(x,y-.11-i*.14,z,.04,.063,.04,i===0?red:silver)
    const cloth=new T.PlaneGeometry(.61,.195,16,3)
    cloth.translate(.305,0,0)
    const finish=Array.from({length:cloth.attributes.position.count},()=>[.96,.14,.075,5])
    cloth.setAttribute('finish',new T.Float32BufferAttribute(finish.flat(),4))
    const flag=new T.Mesh(cloth,mat)
    flag.position.set(x,y-.071,z)
    group.add(flag)
    flags.push({cloth,rest:cloth.attributes.position.array.slice(),shift:x*1.4+z*.48})
  }
  b.finishMesh()
  group.userData.animate=t=>{
    for(const {cloth,rest,shift} of flags){
      const p=cloth.attributes.position
      for(let j=0;j<p.count;j++){
        const x=rest[j*3],y=rest[j*3+1],a=x*12-t*5.9+shift+y
        p.setXYZ(j,x,y+x*(.059*Math.sin(a)+.082*Math.cos(t*2.7+shift)),x*(.16*Math.sin(a)+.064*Math.sin(2*a)))
      }
      p.needsUpdate=true
      cloth.computeVertexNormals()
    }
  }
  return group
}

// Portable deck. The cartridge, reels, VU segments and transport move independently.
export function cassetteDeck(mat,surface){
  const group=new T.Group(),tray=new T.Group()
  // Back plate flush to the snow, face and cassette door pointing upwards.
  group.position.set(-3.1,4.282,3.48)
  group.scale.setScalar(.032)
  group.rotation.set(-Math.PI/2,-.53,0,'YXZ')
  group.updateMatrix()
  const probe=new T.Vector3()
  function groundLevel(x,y){
    probe.set(x,y,0).applyMatrix4(group.matrix)
    return (surface(probe.x,probe.z)-group.position.y)/group.scale.x
  }
  group.add(tray)
  const shell=batch(group,mat),cart=batch(tray,mat)
  const graphite=[.108,.109,.13,0],ink=[.025,.034,.04,0],alu=[.46,.51,.525,1]
  const paper=[.974,.892,.727,0],stripe=[.96,.21,.115,6]
  function plate(b,x,y,z,w,h,d,r,c){
    const path=new T.Shape(),a=w/2-r,k=h/2-r
    path.moveTo(-a,-k-r)
    path.lineTo(a,-k-r);path.quadraticCurveTo(a+r,-k-r,a+r,-k)
    path.lineTo(a+r,k);path.quadraticCurveTo(a+r,k+r,a,k+r)
    path.lineTo(-a,k+r);path.quadraticCurveTo(-a-r,k+r,-a-r,k)
    path.lineTo(-a-r,-k);path.quadraticCurveTo(-a-r,-k-r,-a,-k-r)
    const bevel=Math.min(.042,d*.32,r*.44)
    const slab=new T.ExtrudeGeometry(path,{depth:d,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:5})
    b.add(slab,c,x,y,z-d/2)
  }
  function screw(b,x,y,z,r){
    b.drum(x,y,z,r,.039,ink,18)
    b.drum(x,y,z+.023,r*.78,.022,alu,16)
    for(const a of [.42,1.99])b.box(x,y,z+.036,r*1.17,r*.23,.01,black,a)
  }
  // Housing seams, vent grille mesh and the raised scale on the volume dial.
  for(let i=0;i<8;i++)shell.box(2.04,-2.523+i*.063,.389,1.38,.009,.009,iron)
  for(let i=0;i<10;i++){
    const a=1.27-i*.282
    shell.box(1.29+.456*Math.sin(a),2.995,-.257+.456*Math.cos(a),.019,.034,.045,silver,0,0,a)
  }
  for(const s of [-1,1]){
    shell.box(s*3.204,.1,-.44,.076,4.6,.04,alu)
    shell.box(s*2.88,-1.493,.49,.156,.016,.081,alu)
    shell.box(s*2.88,-1.443,.49,.156,.016,.081,alu)
  }
  // Anodised back, seam, rubber gasket, brushed front rails.
  plate(shell,0,0,-.32,6.42,5.51,.85,.25,iron)
  plate(shell,0,0,.115,6.435,5.54,.07,.22,black)
  plate(shell,0,0,.24,6.4,5.49,.18,.214,alu)
  plate(shell,0,.36,.359,6.16,4.52,.092,.147,ink)
  plate(shell,0,.36,.417,6.01,4.34,.044,.105,graphite)
  plate(shell,0,.44,.458,5.82,3.83,.078,.093,black)
  for(const s of [-1,1]){
    for(let i=0;i<31;i++)shell.box(s*3.247,-2.14+i*.119,-.325,.034,.046,.592,black)
    shell.box(s*2.88,-1.8,.486,.166,.232,.16,iron)
    shell.box(s*2.88,-1.8,.578,.096,.14,.018,silver)
    screw(shell,s*2.99,-2.48,.357,.082)
    screw(shell,s*2.96,2.54,.385,.074)
    shell.box(s*3.264,1.948,-.287,.118,.72,.44,steel)
    for(let j=0;j<7;j++)shell.box(s*3.33,1.71+j*.078,-.287,.025,.024,.39,iron)
  }
  for(let i=0;i<21;i++)shell.box(1.38+i*.066,-2.31,.371,.038,.49,.032,black)
  for(let i=0;i<4;i++){
    const x=-2.4+i*.724
    plate(shell,x,2.832,-.284,.626,.176,.51,.033,i===0?red:steel)
    shell.box(x,2.939,-.279,.513,.031,.331,i===0?red:iron)
  }
  // Cable ferrule, volume dial and cable curving back down behind the case.
  for(const [y,r,d,c] of [[2.805,.276,.14,black],[2.98,.182,.266,steel],[3.204,.133,.235,iron]]){
    shell.add(new T.CylinderGeometry(r,r,d,32),c,2.33,y,-.28)
  }
  // A loose lead lies on the drift, returning to a knurled jack.
  const route=new T.CatmullRomCurve3([
    [2.33,3.3],[2.46,3.95],[3.3,4.52],[4.57,4.27],
    [5.16,3.04],[4.12,1.58],[3.84,.41],[4.46,-1.23],
    [4.27,-2.62],[3.47,-3.58],[2.34,-3.81]
  ].map(([x,y])=>new T.Vector3(x,y,0)))
  const jack=Math.max(...[1.2,1.5,1.9,2.1,2.34].map(x=>groundLevel(x,-3.81)))+.112
  const lead=route.getSpacedPoints(86)
  lead.forEach((v,i)=>{
    const seat=groundLevel(v.x,v.y)+.08
    const start=T.MathUtils.lerp(-.28,seat,T.MathUtils.smoothstep(i,0,9))
    v.z=T.MathUtils.lerp(start,jack,T.MathUtils.smoothstep(i,80,86))
  })
  shell.add(new T.TubeGeometry(new T.CatmullRomCurve3(lead),128,.073,8,false),black)
  for(const [x,r,h,c] of [[2.08,.15,.57,iron],[1.75,.18,.18,silver],[1.4,.061,.55,[.76,.57,.29,1]],[1.27,.065,.044,black]]){
    shell.add(new T.CylinderGeometry(r,r,h,18),c,x,-3.81,jack,0,0,Math.PI*.5)
  }
  for(let i=0;i<4;i++)shell.add(new T.CylinderGeometry(.161,.161,.026,16),steel,1.97+i*.075,-3.81,jack,0,0,Math.PI*.5)
  shell.add(new T.CylinderGeometry(.435,.435,.242,48),iron,1.29,2.88,-.257)
  for(let i=0;i<40;i++){
    const a=tau*i/40
    shell.box(1.29+.44*Math.cos(a),2.869,-.257+.44*Math.sin(a),.04,.205,.036,alu,0,0,-a)
  }
  plate(shell,-1.01,-2.304,.404,3.71,.625,.102,.056,ink)
  const keys=[]
  for(let i=0;i<5;i++){
    const key=batch(group,mat)
    plate(key,0,0,0,.649,.51,.173,.044,i===2?red:steel)
    if(i===1||i===2||i===3){
      const dir=i===1?-1:1
      for(const x of (i===2?[0]:[-.084,.084])){
        const r=i===2?.143:.101
        const triangle=new T.CylinderGeometry(r,r,.02,3)
        triangle.rotateX(Math.PI*.5)
        triangle.rotateZ(dir*Math.PI*.5)
        key.add(triangle,ink,x,0,.117)
      }
    }else if(i===0)key.box(0,0,.116,.159,.159,.019,black)
    else for(const s of [-1,1])key.box(s*.062,0,.116,.066,.213,.019,black)
    const mesh=key.finishMesh()
    mesh.position.set(-2.446+i*.718,-2.303,.562)
    keys.push(mesh)
  }
  for(const s of [-1,1]){
    shell.drum(s*1.366,.465,.499,.235,.052,iron)
    shell.drum(s*1.366,.465,.527,.134,.034,alu,8)
    shell.box(s*2.49,.42,.508,.074,2.4,.032,steel)
    cart.drum(s*1.366,0,-.116,.38,.037,ink)
    cart.arc(s*1.366,0,-.138,.283,.13,.024,alu)
  }
  cart.box(0,1.04,-.126,4.52,.166,.017,stripe)
  shell.finishMesh()
  const meter=[]
  for(let i=0;i<29;i++){
    const segment=batch(group,mat)
    segment.box(0,0,0,.114,.081,.02,i>21?red:[.92,.723,.44,2])
    const mesh=segment.finishMesh()
    mesh.position.set(-2.415+i*.165,-1.692,.47);meter.push(mesh)
  }
  // Cassette case, label stock, printed registration marks and inspection window.
  tray.position.set(0,.465,.615)
  plate(cart,0,0,0,5.56,3.524,.182,.112,graphite)
  plate(cart,0,.207,.119,5.126,2.487,.046,.126,paper)
  plate(cart,0,.021,.166,4.48,1.344,.042,.38,ink)
  plate(cart,0,.021,.208,4.326,1.184,.062,.36,black)
  cart.box(0,1.019,.156,5.115,.484,.015,stripe)
  cart.box(0,-.856,.164,5.046,.169,.029,stripe)
  for(let i=0;i<7;i++)cart.box(1.09+i*.165,1.018,.183,.088,.48,.015,paper,-.43)
  for(let i=0;i<3;i++)cart.box(-.447,1.147-i*.122,.181,.966,.034,.023,ink)
  for(let i=0;i<17;i++)cart.box(-.431+i*.054,-.371,.265,.015,i%4?.081:.147,.016,alu)
  for(let j=0;j<3;j++)cart.box(-.37+.382*j,-1.356,.126,.16,.031,.017,steel)
  cart.box(0,0,.269,1.19,.264,.05,steel)
  cart.box(0,0,.304,1.066,.158,.024,ink)
  for(let j=0;j<3;j++)cart.box(0,-.055+j*.044,.322,1.054,.031,.009,[.23,.135,.091,1])
  cart.box(0,.067,.331,1.045,.012,.008,steel)
  cart.box(0,-1.097,.143,4.91,.013,.012,ink)
  for(const s of [-1,1]){
    cart.box(s*1.741,-1.414,.136,.073,.554,.044,steel,s*.33)
    for(const y of [-1.535,1.535])screw(cart,s*2.565,y,.123,.083)
    cart.drum(s*1.377,-1.495,.129,.114,.048,ink)
    cart.drum(s*.974,-1.538,.132,.066,.055,alu)
    cart.arc(s*1.366,0,.252,.578,.053,.011,steel,0,tau,76)
    for(let j=0;j<8;j++)cart.box(s*2.219,-1.576+j*.061,.113,.438,.024,.018,iron)
  }
  cart.box(0,-1.694,.134,3.61,.045,.041,iron)
  // Block-printed side A and the two digits identifying the loaded tape.
  for(const s of [-1,1])cart.box(-2.137+s*.073,1.019,.191,.056,.326,.015,ink,s*.345)
  cart.box(-2.137,.986,.191,.174,.046,.017,ink)
  const digits=[]
  for(let j=0;j<4;j++){
    const num=batch(tray,mat)
    for(const [k,segments] of ['abcdef',['bc','abdeg','abcdg','bcfg'][j]].entries()){
      const x=-1.71+.245*k
      for(const [i,[dx,dy,v]] of [[0,1,0],[1,.5,1],[1,-.5,1],[0,-1,0],[-1,-.5,1],[-1,.5,1],[0,0,0]].entries()){
        if(segments.includes('abcdefg'[i]))num.box(x+dx*.078,1.019+dy*.148,.191,v?.037:.166,v?.158:.033,.019,ink)
      }
    }
    digits.push(num.finishMesh())
    digits.at(-1).visible=digits.length===1
  }
  // Rings of exposed magnetic tape, narrow registration marks and hubs.
  for(const s of [-1,1]){
    for(let i=0;i<5;i++)cart.arc(s*1.366,0,.293,.51+i*.012,.007,.01,[.36,.213,.173,1],0,tau,86)
    for(let i=0;i<23;i++){
      const a=i/23*tau
      cart.box(s*1.366+.604*Math.cos(a),.604*Math.sin(a),.25,.04,.009,.006,alu,a)
    }
    for(let k=0;k<14;k++)cart.box(s*(.732+k*.075),-.86,.183,.022,.134,.016,ink)
  }
  cart.finishMesh()
  const reels=[]
  for(const side of [-1,1]){
    const r=batch(tray,mat)
    r.drum(0,0,.275,.492,.05,black)
    r.arc(0,0,.321,.434,.153,.047,paper,0,tau,64)
    r.arc(0,0,.344,.369,.021,.012,alu)
    for(let i=0;i<6;i++){
      const a=i*tau/6
      r.box(Math.sin(a)*.259,-Math.cos(a)*.259,.325,.123,.141,.064,paper,a)
      r.box(Math.sin(a)*.394,-Math.cos(a)*.394,.352,.071,.047,.015,iron,a)
    }
    r.drum(0,0,.309,.139,.04,steel,8);r.drum(0,0,.338,.086,.04,ink,6)
    const hub=r.finishMesh()
    hub.position.x=side*1.366
    reels.push(hub)
  }
  const tapeLift=x=>1.83*(1-T.MathUtils.smoothstep(x,.87,.981))
  let loaded=0,exchange=0
  function animate(t,dt,state){
    const track=state.track
    if(loaded!==track&&!exchange)exchange=.001
    if(exchange){
      exchange=state.reduced?1:Math.min(1,exchange+dt*1.2)
      if(exchange>=.5)loaded=track
      if(exchange===1)exchange=0
    }
    const lift=Math.sin(exchange*Math.PI)**2
    tray.position.z=.615+tapeLift(state.route)+Math.sqrt(lift)*2.21
    tray.position.y=.465+.496*lift
    tray.rotation.z=.21*Math.sin(Math.PI*T.MathUtils.smoothstep(state.route,.827,.966))
    tray.rotation.x=-Math.PI*2*(exchange*exchange*(3-2*exchange))
    digits.forEach((g,i)=>g.visible=loaded===i)
    mat.uniforms.tape.value=loaded
    for(const [j,g] of reels.entries())if(state.playing&&!state.reduced)g.rotation.z-=dt*(1.71+j*.32)
    keys.forEach((key,i)=>{
      const pressed=state.pressed===i||(i===2&&state.playing)||(i===4&&!state.playing)
      const goal=pressed?.486:state.hoverKey===i?.64:.562
      key.position.z=state.reduced?goal:T.MathUtils.lerp(key.position.z,goal,1-Math.exp(-dt*25))
    })
    const peak=Math.max(...state.levels.slice(0,10))
    meter.forEach((m,j)=>m.visible=state.playing&&j<1+27*peak)
  }
  return {group,keys,animate,lift:tapeLift}
}

export function ridges(mat){
  const group=new T.Group()
  const ranges=[
    [[-.7,13,.4],[-.11,18,.24],[.14,12,.16],[.37,7,.17],[.68,6,.13],[.93,14,.22],[1.22,15,.24],[1.51,13,.19]],
    [[-.16,28,.32],[.062,39,.2],[.24,24,.19],[.39,17,.21],[.76,16,.22],[.91,32,.23],[1.065,30,.17],[1.36,37,.3],[1.85,29,.31]],
    [[-.51,42,.49],[-.08,37,.24],[.147,42,.21],[.371,37,.185],[.56,14,.25],[.73,31,.23],[.85,43,.2],[1.115,53,.28],[1.51,43,.32],[1.92,44,.47]]
  ]
  // A low belt of conifers breaks up the waterline in the distance.
  const belt=batch(group,mat)
  const fir=new T.ConeGeometry(1,1,4,1,true)
  for(let n=0;n<3800;n++){
    const a=rand()*2.2-.22
    const radius=49+6*Math.cos(a*12)+rand()*3
    const fall=T.MathUtils.smoothstep(a,.64,.99)
    const rise=1.38+1.31*Math.sin(a*16)+1.85*fall+hill(a*23,2)*.85
    const ridge=Math.max(0,rise*.71)
    const height=.12+rand()**2*.68
    if(ridge<.1)continue
    const x=-Math.sin(a)*radius,z=-Math.cos(a)*radius
    const tone=[.073,.052,.098,-3]
    belt.box(x,ridge*.5-.24,z,.78,ridge+.14,.77,tone,0,0,a)
    belt.add(fir,tone,x,ridge+height*.31-.21,z,0,a,0,.079+height*.126,height*1.24,.138)
  }
  belt.finishMesh()
  for(let k=0;k<ranges.length;k++){
    const span=[89,127,178][k],cols=1792,rows=32
    const geo=new T.PlaneGeometry(1,1,cols,rows),p=geo.attributes.position
    const finish=new Float32Array(p.count*4)
    for(let i=0;i<=cols;i++){
      const a=.49+(i/cols-.5)*3.1
      const x=span*a+74*k
      let peak=5+4*k
      for(const [center,top,width] of ranges[k]){
        const side=a<center?.82:1.16
        peak=Math.max(peak,top*(1-Math.abs(a-center)/(width*side)))
      }
      const backbone=hill(x*.147,k+.4)
      const crest=peak*.86+(4+k)+backbone*2.36+hill(x*.49,1.3)*1.13+.66*hill(x*1.53,k)+.26*hill(x*3.4,k)
      const rib=Math.abs(Math.sin(.42*x+backbone*1.28))
      const bend=5.3*Math.sin(a*9+3*k)+2.4*Math.cos(23*a)
      for(let j=0;j<=rows;j++){
        const idx=j*(cols+1)+i,f=j/rows
        const flank=Math.sin(f*Math.PI)
        const cut=hill(x*.42,f*5.2+k)
        const radius=span-(25+k*10)*f+4.8*backbone+flank*(6.4*rib+1.6*cut)
        const angle=a+(bend*f+.38*flank*cut)/span
        const height=crest*(.745+.044*k)*(1-.475*T.MathUtils.smoothstep(a,.47,.77))*(1-f)-5*f+flank*(2.8*cut-4.1*rib)
        p.setXYZ(idx,-Math.sin(angle)*radius,height,-Math.cos(angle)*radius)
        finish[idx*4]=k
        finish[idx*4+1]=rib
        finish[idx*4+2]=f
        finish[idx*4+3]=-2
      }
    }
    geo.computeVertexNormals()
    geo.setAttribute('finish',new T.BufferAttribute(finish,4))
    group.add(new T.Mesh(geo,mat))
  }
  return group
}
