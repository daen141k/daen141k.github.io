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
// The camera passes the tips of the spruces by the wire stays.
// Each crown is built in whorls, with tapered boughs and split tips.
function spruce(layers,seed){
  const vertices=[],faces=[]
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<layers;i++){
    const u=i/layers
    const radius=.174*Math.pow(1-u,.82)
    const height=.254+.785*u
    const limbs=5+Math.floor(random()*4)
    for(let j=0;j<limbs;j++){
      const a=tau*(j+.22*random())/limbs+i*2.39
      const x=Math.cos(a),z=Math.sin(a)
      const length=radius*(.63+.42*random())
      const y=height+(.49-random())*.49/layers
      const drop=length*(.14+random()*.81)
      const base=vertices.length/3
      vertices.push(0,y+.68/layers,0,0,y-1.6/layers,0)
      const branches=layers>8?8:4
      for(let k=0;k<=branches;k++){
        const d=2*k/branches-1
        const reach=length*(1.-.49*Math.abs(d))*(k%2?.62:.87+.27*random())
        const spread=length*d*.48
        const h=y-drop*(reach/length)+(.46-random())*.055*(1.-u)
        vertices.push(x*reach-z*spread,h,z*reach+x*spread)
        if(k>0)faces.push(base,base+1+k,base+2+k,base+1,base+2+k,base+1+k)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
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
  const rock=new T.DodecahedronGeometry(1),trees=[spruce(6,419),spruce(13,127),spruce(14,467)]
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
    box(x,y+size*.43,z,.015*size,size,.015*size,pine)
    const fine=x<-2.4&&size>.35
    const tree=trees[fine?1+Math.round(Math.abs(Math.cos(x*13))):0]
    add(tree,pine,x,y,z,0,x,.043*Math.sin(x*3),size,size,size)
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
  const cols=1380
  const shore=new T.PlaneGeometry(1,1,cols,3)
  const pos=shore.attributes.position
  const tone=[.073,.052,.098,-3]
  const pigment=new Float32Array(pos.count*4)
  for(let n=0;n<=cols;n++){
    const a=n/cols*2.35-.41
    const radius=49+6*Math.cos(a*12)+.75*hill(a*52,1.4)
    const fall=T.MathUtils.smoothstep(a,.64,.99)
    const rise=1.38+1.31*Math.sin(a*16)+1.85*fall+hill(a*23,2)*.85
    const ridge=Math.max(.08,rise*.71+.12*hill(a*140,.71))
    for(let j=0;j<=3;j++){
      const i=n+j*(cols+1),r=radius-(j/3)**2*2.52
      pos.setXYZ(i,-Math.sin(a)*r,ridge-(ridge+.34)*j/3,-Math.cos(a)*r)
      pigment.set(tone,4*i)
    }
    for(let j=0;j<3;j++){
      const height=.09+rand()**2*.63
      const r=radius+.41*rand()+j*.64
      const angle=a+.0015*rand()
      const x=-Math.sin(angle)*r,z=-Math.cos(angle)*r
      belt.add(fir,tone,x,ridge+height*.31-.12,z,0,a,0,.052+height*.127,height*1.36,.128)
    }
  }
  shore.computeVertexNormals()
  shore.setAttribute('finish',new T.BufferAttribute(pigment,4))
  group.add(new T.Mesh(shore,mat))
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
        const height=crest*(.745+.044*k)*(1-.475*T.MathUtils.smoothstep(a,.47,.77))*(1-f)-5*f+flank*(2.8*cut-4.1*rib)-(j===rows?82:0)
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
