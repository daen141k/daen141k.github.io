import * as T from './assets/three.js'
import {marks} from './marks.js?v=20'
import {outlines} from './outlines.js?v=20'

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
  const {box,arc,wire,drum,add,finishMesh}=batch(group,material)
  const cy=5.72
  // Foundation, retaining walls and access ramp.
  box(0,.1,0,10.6,1.9,4.1,dark)
  box(0,1.08,0,8.85,.58,3.54,stone)
  box(0,1.43,0,7.36,.18,3.03,iron)
  for(const s of [-1,1]){
    for(let j=0;j<10;j++){
      const h=1.74-j*.077+rand()*.05
      box(s*(.39+j*.51),h*.5-.28,2.1,.485,h,.51,[.16+rand()*.12,.24,.25,0])
      box(s*(.39+j*.51),h-.27,2.09,.5,.065,.59,steel)
      if(j%2===0)box(s*(.39+j*.51),h-.4,2.37,.19,.021,.01,ivory)
    }
    box(s*2.85,1.95,0,.62,2.22,2.33,dark,-s*.43)
    box(s*3.48,1.9,0,.13,2.46,2.11,iron,-s*.42)
    box(s*.4,.66,2.42,.075,1.3,.15,iron)
    box(s*.35,.72,2.53,.022,1.4,.035,red)
    for(let j=0;j<18;j++)box(s*(.52+j*.237),1.69,1.65,.018,.34,.018,steel)
    for(const y of [1.71,1.845])box(s*2.55,y,1.65,4.35,.015,.017,steel)
  }
  for(let i=0;i<18;i++)box(0,.045+i*.08,5.23-i*.158,1.07,.08,.23,stone)
  // Outer segmented breakwater, recessed expansion seams and paired armour bands.
  arc(0,cy,0,4.55,.97,1.62,black,0,tau,192)
  for(let j=0;j<44;j++){
    const a=j*tau/44,shade=.26+rand()*.145
    arc(0,cy,0,4.62+rand()*.035,.98,1.85+rand()*.04,[shade,shade+.044,shade+.053,0],a+.002,tau/44-.004,6,.035)
    for(const r of [3.83,4.45]){
      drum(r*Math.sin(a+.075),cy-r*Math.cos(a+.075),.956,.031,.034,iron,8)
    }
    for(const z of [-.69,.67])box(4.65*Math.sin(a),cy-4.65*Math.cos(a),z,.115,.065,.26,steel,a)
    if(j%4===0){
      const theta=a+.041
      box(Math.sin(theta)*4.09,cy-Math.cos(theta)*4.09,.972,.094,.72,.084,iron,theta)
      box(Math.sin(theta)*4.09,cy-Math.cos(theta)*4.09,1.017,.032,.59,.016,steel,theta)
    }
  }
  for(const z of [-.99,.99]){
    arc(0,cy,z,4.67,.074,.11,steel)
    arc(0,cy,z,3.717,.14,.12,iron)
    arc(0,cy,z,3.617,.032,.135,silver)
  }
  for(const z of [-.56,-.49,.51,.58]){
    arc(0,cy,z,4.696,.046,.048,steel)
    arc(0,cy,z,3.583,.048,.045,steel)
  }
  for(let j=0;j<144;j++){
    const a=j*tau/144
    box(Math.sin(a)*3.56,cy-Math.cos(a)*3.56,0,.046,.052,1.62,iron,a)
    box(Math.sin(a)*3.786,cy-Math.cos(a)*3.786,.97,.014,j%6===0?.14:.042,.019,j%6===0?silver:steel,a)
  }
  // Survey lamps and bolted stanchions on the tidal landing.
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=s*(1.15+.71*i)
      box(x,1.44,2.22,.066,.73,.066,iron)
      box(x,1.81,2.22,.082,.038,.077,steel)
      if(i===0||i===4)box(x,1.836,2.22,.085,.028,.08,red)
    }
    for(const y of [1.56,1.77])box(s*2.56,y,2.22,2.87,.023,.024,steel)
    for(let j=0;j<3;j++){
      const a=s*(2.36+.13*j)
      const x=Math.sin(a)*4.37,y=cy-Math.cos(a)*4.37
      drum(x,y,.99,.065,.09,iron,12)
      drum(x,y,1.043,.032,.02,silver,10)
    }
  }
  // Anchors for the hanging power lines, ribs and secondary conduits.
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const a=s*(1.68+.107*i)
      box(4.62*Math.sin(a),cy-4.62*Math.cos(a),0,.072,.16,2.1,iron,a)
      for(const z of [-1.04,1.04])drum(Math.sin(a)*4.57,cy-Math.cos(a)*4.57,z,.06,.105,steel,8)
    }
    for(let i=0;i<14;i++){
      box(.65*s,.13+.08*i,5.08-.158*i,.022,.51,.025,iron)
    }
    box(.65*s,1.15,4.05,.03,.032,2.55,steel,0,.47)
    for(let j=0;j<7;j++){
      const x=s*(.6+j*.4)
      box(x,1.22,2.41,.03,.24,.046,black)
      box(x,1.33,2.45,.063,.071,.04,steel)
    }
    for(let j=0;j<8;j++){
      const a=2.2+s*.02+j*.042
      box(s*(4.7*Math.sin(a)),cy-4.7*Math.cos(a),.2,.12,.08,1.3,iron,s*a)
    }
  }
  for(let j=0;j<40;j++){
    const a=tau*j/40
    arc(0,cy,-.18,3.555,.102,.06,steel,a,.11,6)
    if(j%5===0)arc(0,cy,.41,3.54,.064,.05,red,a-.016,.033,4)
  }
  // Upper maintenance walkway, guard rails, relays, signal cables.
  for(let j=0;j<32;j++){
    const a=(j-15.5)*.043
    for(const z of [-.57,.61])box(Math.sin(a)*4.806,cy+Math.cos(a)*4.806,z,.013,.26,.019,iron,-a)
  }
  for(const z of [-.57,.61])for(const r of [4.81,4.937])arc(0,cy,z,r,.016,.018,iron,Math.PI-.67,1.34,92,.002)
  for(const [x,y,z,h] of [[2.34,9.78,.13,1.14],[2.12,9.83,.14,.73],[-.93,10.29,-.39,.6],[-4.34,1.28,-.48,2.31],[4.51,1.01,.22,1.42]]){
    box(x,y+h*.5,z,.042,h,.042,iron)
    box(x,y+h*.31,z,.092,h*.55,.08,steel)
    for(let j=1;j<5;j++)box(x,y+h*j*.186,z,.14,.021,.1,black)
    box(x,y+h,z,.069,.094,.069,beacon)
    wire([[x,y+h*.76,z],[x+.23,y+h*.3,z],[x+.53,y-.25,z]],.008)
  }
  for(let j=0;j<7;j++){
    const yd=6.64+j*.159
    wire([[3.93,yd,.17-j*.15],[5.3,yd-1.42,.12-j*.21],[8.1,yd-2.55-j*.18,-.34-j*.26],[13,yd-1.96-j*.26,-2],[18,yd+1,-4]],j%3?.016:.035)
  }
  for(let j=0;j<5;j++){
    const delta=rand()*1.14
    wire([[-3.72,7.12+delta,.24],[-4.78,4.71-delta,.31],[-4.54,2.5+delta,.17],[-4.34,1.5,.1]],.017)
  }
  for(let j=0;j<130;j++){
    const a=rand()*tau,r=3.1+rand()*3.77
    if(Math.cos(a)>.9)continue
    const size=.21+rand()**2*.96
    add(new T.DodecahedronGeometry(1,0),[.085,.106,.114,0],Math.sin(a)*r,-.15,Math.cos(a)*r*.75,rand(),rand(),rand(),size,size*.65,size*.82)
  }
  finishMesh()
  const beam=batch(group,material)
  beam.box(0,cy,0,.031,7.17,.032,[1,.38,.29,2])
  for(const s of [-1,1]){
    beam.box(0,cy+s*3.55,0,.61,.09,.63,iron)
    beam.box(0,cy+s*3.49,0,.19,.06,.22,red)
  }
  const ray=beam.finishMesh()
  const halo=new T.Mesh(new T.PlaneGeometry(1.43,7.16),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{power:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float power;void main(){
      float x=abs(p.x-.5);float a=exp(-x*58.)+.32*exp(-x*10.);
      gl_FragColor=vec4(1.,.04,.024,a*(.77+power));
    }`
  }))
  halo.position.y=cy;group.add(halo)
  return {group,ray,halo}
}

// Snowfield in the foreground and eroded ridges in the distance.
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
  for(const [x,z,len] of [[-4.9,3.8,1.14],[-6.12,2.2,.92],[4.28,-1.7,1.47],[4.83,2.85,1.45],[3.3,4.14,.86],[-7.28,-1.28,1.28]]){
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
  const graphite=[.112,.139,.159,0],ink=[.025,.034,.04,0],alu=[.46,.51,.525,1]
  const paper=[.86,.846,.762,0],stripe=[.96,.21,.115,6]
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
    tray.position.z=.615+Math.sqrt(lift)*2.21
    tray.position.y=.465+.496*lift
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
  return {group,keys,animate}
}

// The sign is a set of extruded font contours with real side walls and bevels.
export function harborSign(mat){
  const group=new T.Group(),letters=batch(group,mat)
  const mounts=[]
  for(const contours of outlines){
    const path=new T.ShapePath()
    for(const [op,...coordinates] of contours){
      if(op==='Z')path.currentPath.closePath()
      else path[{M:'moveTo',L:'lineTo',Q:'quadraticCurveTo',C:'bezierCurveTo'}[op]](...coordinates)
    }
    const shapes=path.toShapes(false)
    // Cast aluminium with a dark return, a fine reveal, and a milled front edge.
    const casting=new T.ExtrudeGeometry(shapes,{
      depth:17.2,curveSegments:8,bevelSegments:2,bevelSize:.84,bevelThickness:1.04
    })
    casting.computeBoundingBox()
    const {min,max}=casting.boundingBox
    mounts.push((min.x+max.x)*.5)
    letters.add(casting,[.25,.31,.34,10])
    letters.add(new T.ExtrudeGeometry(shapes,{
      depth:2.6,curveSegments:10,bevelSegments:3,bevelSize:1.12,bevelThickness:1.46
    }),[.87,.915,.96,9],0,0,19.5)
  }
  const mesh=letters.finishMesh()
  mesh.geometry.computeBoundingBox()
  const box=mesh.geometry.boundingBox,size=box.getSize(new T.Vector3())
  mesh.position.set(-box.min.x-size.x/2,-box.min.y,-box.max.z)
  mesh.rotation.x=.051
  mounts.forEach((x,i)=>mounts[i]=x+mesh.position.x)
  // Armoured signal panel. The bezels, box sections and the submerged legs
  // are static relative to the dock, so they share a single draw call.
  const panel=batch(group,mat),keys=[],span=size.x
  const patina=[.31,.385,.407,10],zinc=[.64,.701,.72,10],hull=[.18,.24,.27,10]
  const enamel=[.86,.94,1,8],rubber=[.029,.041,.046,0],oxide=[.59,.135,.078,10]
  const half=span*.5
  function casing(x,y,z,w,h,d,r,c,b=1.5){
    const sh=new T.Shape()
    const a=w/2,k=h/2
    sh.moveTo(-a+r,-k)
    for(const [x,y] of [[a-r,-k],[a,-k+r],[a,k-r],[a-r,k],[-a+r,k],[-a,k-r],[-a,-k+r]])sh.lineTo(x,y)
    sh.closePath()
    panel.add(new T.ExtrudeGeometry(sh,{depth:d,bevelSegments:2,bevelSize:b,bevelThickness:b}),c,x,y,z-d*.5)
  }
  function bolt(x,y,z,r){
    panel.drum(x,y,z,r*1.35,1.9,black,10)
    panel.drum(x,y,z+1.53,r,2.1,zinc,6)
    panel.box(x,y,z+2.69,r*1.45,.82,.4,black,.7*x)
  }
  function post(x,y,z,r,h,c){
    panel.add(new T.CylinderGeometry(r,r,h,16),c,x,y,z)
  }

  // The lettering is fastened to a channel rather than a flat backing plate.
  panel.box(0,-4,-12,span+30,6,36,patina)
  panel.box(0,-10,-14,span+6,7,18,iron)
  panel.box(0,-13,-10,span+21,3,28,zinc)
  for(const x of mounts){
    panel.box(x,1,-17,19,6,21,black)
    panel.box(x,-4,4,22,6,6,hull)
    for(const s of [-1,1])bolt(x+7*s,-4,7,1.27)
  }
  casing(0,-76,-46,span+24,122,52,22,hull,2.5)
  casing(0,-76,-16,span+9,114,11,17,black)
  for(let i=0;i<5;i++){
    const x=(i-2)*span*.194
    // Independent cast pockets, serrated lock rings and calibrated witness marks.
    casing(x,-74,-9,span*.194-6,109,13,16,patina,2)
    casing(x,-74,-1,span*.194-10,104,3,14,hull,.67)
    panel.drum(x,-74,1,51,5,rubber,56)
    panel.arc(x,-74,4,49,6,10,patina,0,tau,52,1.4)
    panel.arc(x,-74,9,47.5,1.45,2,zinc,0,tau,56,.5)
    panel.arc(x,-74,8,43.6,2.65,5,iron,0,tau,56,.6)
    for(let k=0;k<32;k++){
      const a=k*tau/32
      panel.box(x+45*Math.sin(a),-74+45*Math.cos(a),9.5,k%4===0?2:1,3.8,1.55,k%4===0?zinc:iron,-a)
    }
    for(const s of [-1,1])for(const v of [-1,1])bolt(x+s*42,-74+v*40,1.15,3.1)
    panel.box(x,-23,2,17,3.5,2,black)
    panel.box(x,-23,3.35,11,1.84,1,i===4?red:ivory)
    for(let k=0;k<5;k++)panel.box(x+(k-2)*6,-124,2,3.7,2,1.5,rubber)
  }
  for(const s of [-1,1]){
    const x=s*(half+13)
    // Raised end stops protect the terminals. Two marker lamps match the gate.
    casing(x,-73,-28,28,139,62,8,iron)
    casing(x,-77,4,22,115,8,6,patina)
    for(const y of [-26,-126])bolt(x,y,10,3.5)
    for(let i=0;i<8;i++)panel.box(x,-46-i*8,9.3,17,4,3.2,black,-.29*s)
    post(x,-4,4,7.2,50,iron)
    post(x,16,4,9,8,patina)
    post(x,33,4,4.2,31,steel)
    post(x,44,4,6.6,4,black)
    post(x,52,4,4.8,12,red)
    post(x,59,4,5.6,2.7,iron)
    for(let i=0;i<3;i++){
      const off=x+s*(10+i*4)
      panel.wire([[x,10-i*7,-22],[off,-5,-22],[off+7*s,-31-i*6,-15],
        [off+5*s,-78,-8],[x,-115+i*4,-5]],i===0?2.45:1.75,i===1?oxide:rubber)
    }
    for(const z of [-8,-50]){
      const leg=s*span*.39
      post(leg,-276,z,11,256,hull)
      post(leg,-215,z,15.2,48,iron)
      for(const y of [-203,-227,-253]){
        post(leg,y,z,16.3,5,patina)
        post(leg,y-4,z,15.8,3,black)
      }
      panel.box(leg,-183,z,40,13,36,iron)
      panel.box(leg*.83,-219,z,9,110,9,patina,s*.81)
      panel.box(leg*1.11,-214,z,8,84,10,steel,-s*.66)
    }
    // A maintenance loop hangs below each bank of sockets.
    for(let i=0;i<3;i++){
      const a=s*(half-49-i*9)
      panel.wire([[a,-134,4],[a-s*7,-175,8],[a-s*78,-201-i*8,-7],
        [a-s*146,-184-i*5,-18],[a-s*172,-137,-10]],i===0?3.05:2.1,i===1?steel:rubber)
    }
  }
  // An open catwalk, with alternating cross braces and a centre access ladder.
  const edge=half+22
  for(const y of [-139,-180]){
    panel.box(0,y,-18,2*edge,8,75,hull)
    panel.box(0,y,21,2*edge,4,5,patina)
    panel.box(0,y-3.5,21,2*edge,2,6,black)
  }
  for(let i=0;i<16;i++){
    const a=-edge+i*edge/8
    panel.box(a,-160,6,5.5,34,10,iron)
    panel.box(a+edge/16,-159,9,5.5,52,7,patina,i%2?.88:-.88)
    if(i%4===0)panel.box(a+edge/16,-138,25,20,3.7,3,red)
  }
  for(const side of [-1,1]){
    const bumper=side*(edge-9)
    post(bumper,-162,18,13,57,rubber)
    for(let j=0;j<7;j++)post(bumper,-185+j*7.5,18,14.4,4.2,j===4?oxide:iron)
    for(const x of [51,136,222,275])panel.box(side*x,-148,37,3,40,3,zinc)
    for(const y of [-128,-143])panel.box(side*163,y,37,226,2.2,2.2,patina)
    panel.box(side*17,-275,29,4,271,4,hull)
    for(let i=0;i<4;i++)panel.box(side*(208+13*i),-178,25,7,7,3,i%2?zinc:oxide,.39)
  }
  for(let i=0;i<18;i++)panel.box(0,-146-i*15,29,35,3.1,3,hull)
  for(let j=0;j<5;j++){
    const x=(j-2)*span*.194
    const key=batch(group,mat)
    key.drum(0,0,0,40,22,iron,56)
    key.arc(0,0,10,39.6,2.4,4,silver,0,tau,56,.5)
    key.drum(0,0,11,37,4,[.065,.104,.125,1],56)
    key.arc(0,0,13,35.6,1.6,1,j===4?red:steel,0,tau,56,.2)
    if(j<4){
      const vertices=line=>line.map(([x,y])=>new T.Vector2(x*1.88,y*1.88))
      for(const [rim,...holes] of marks[j]){
        const outline=new T.Shape(vertices(rim))
        outline.holes=holes.map(h=>new T.Path(vertices(h)))
        key.add(new T.ExtrudeGeometry(outline,{depth:2.4,bevelEnabled:false}),enamel,0,0,13.2)
      }
    }else{
      for(let i=-1;i<=1;i++)key.drum(i*16,0,14,4.7,3,enamel,20)
    }
    const cap=key.finishMesh()
    const light=batch(cap,mat)
    light.arc(0,0,13.8,36.4,1.9,.45,red,0,tau,56,.19)
    light.finishMesh().visible=false
    cap.position.set(x,-74,5)
    keys.push(cap)
  }
  panel.finishMesh()
  group.userData.keys=keys
  group.userData.width=size.x
  group.userData.height=size.y
  return group
}

// Three mountain ranges. Their profiles follow a broken arête. Each rib
// widens and bends downhill until it merges with the scree at sea level.
export function ridges(mat){
  const group=new T.Group()
  const ranges=[
    [[-.7,13,.4],[-.11,18,.24],[.14,12,.16],[.37,7,.17],[.68,6,.13],[.93,14,.22],[1.22,15,.24],[1.51,13,.19]],
    [[-.16,28,.32],[.062,39,.2],[.24,24,.19],[.39,17,.21],[.76,16,.22],[.91,32,.23],[1.065,30,.17],[1.36,37,.3],[1.85,29,.31]],
    [[-.51,42,.49],[-.08,37,.24],[.147,42,.21],[.371,37,.185],[.56,14,.25],[.73,31,.23],[.85,43,.2],[1.115,53,.28],[1.51,43,.32],[1.92,44,.47]]
  ]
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
      const crest=peak+backbone*2.7+hill(x*.49,1.3)*1.23+.6*hill(x*1.53,k)
      const rib=Math.abs(Math.sin(.42*x+backbone*1.28))
      const bend=5.3*Math.sin(a*9+3*k)+2.4*Math.cos(23*a)
      for(let j=0;j<=rows;j++){
        const idx=j*(cols+1)+i,f=j/rows
        const flank=Math.sin(f*Math.PI)
        const cut=hill(x*.42,f*5.2+k)
        const radius=span-(25+k*10)*f+4.8*backbone+flank*(6.4*rib+1.6*cut)
        const angle=a+(bend*f+.38*flank*cut)/span
        const height=crest*(1-f)-5*f+flank*(2.8*cut-4.1*rib)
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
