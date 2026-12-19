// Adapted from daen141k/17-83, src/geometry.ts, movement.ts, field.ts and studio.ts.
import { CanvasTexture, DataTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, ShaderMaterial, MathUtils, Path, PlaneGeometry, AdditiveBlending } from './assets/three.js'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Float32BufferAttribute,
  Group, Mesh, Shape, TubeGeometry, Vector3
} from './assets/three.js'

export const TAU = Math.PI * 2
export const { sin, cos, PI } = Math
                                                               // albedo, metalness, roughness, lathe finish, print
export const ivory = [0xfffefa, .025, .28, 0]
export const shell = [0xeaeae6, .16, .37, 0]
export const silver = [0xf8f8fc, .97, .175, .38]
export const bright = [0xffffff, 1, .075, .12]
export const satin = [0xebecee, .87, .36, 1]
export const rhodium = [0xaaaeb4, .94, .22, .58]
export const carbon = [0x38393e, .86, .31, .75]
export const ink = [0x191b1d, .24, .38, 0]
export const ruby = [0xce160c, .35, .15, .12]
export const vermilion = [0xff3814, .04, .23, .05]
export const dial = [0xfffefa,.025,.28,0,1]
export const crystal = [0xeaf0f3, .15, .14, 0]

export function polar(r, a)     { return [r*cos(a), r*sin(a)] }

// Batch all surfaces that move as a single part, with a separate finish per vertex.
export class Part extends Group {
          positions = []
          normals = []
          paint = []
          surface = []
          indices = []
  constructor(parent, x=0, y=0, z=0) {
    super()
    this.position.set(x,y,z)
    parent.add(this)
  }

          vertex(x,y,z,nx,ny,nz,m,r) {
    this.positions.push(x,y,z)
    this.normals.push(nx,ny,nz)
    this.paint.push(m[0]>>16,(m[0]>>8)&255,m[0]&255, m[4] || 0)
    this.surface.push(m[1],m[2],m[3],r)
  }

  // Revolve a bevelled cross-section. Hard edges keep independent normals.
  ring(inner,outer,z,h,m,b=.01,
       x=0,y=0, a=0, length=TAU, resolution=0) {
    b = Math.min(b, h*.49, (outer-inner)*.48)
    const lo=z-h/2, hi=z+h/2
    const n=resolution || Math.max(12,Math.ceil(Math.min(160,20+outer*60)*length/TAU))
    const path = []
    const corner=(r,height,start) => {
      for(let j=0;j<=2;j++){
        const angle=start+PI*j/4
        path.push([r+b*cos(angle),height+b*sin(angle),cos(angle),sin(angle)])
      }
    }
    if(inner>0) corner(inner+b,lo+b,PI)
    else path.push([0,lo,0,-1])
    corner(outer-b,lo+b,-PI/2)
    corner(outer-b,hi-b,0)
    if(inner>0) {
      corner(inner+b,hi-b,PI/2)
      path.push(path[0])
    } else path.push([0,hi,0,1])
    const offset=this.positions.length/3, row=path.length
    for(let i=0;i<=n;i++) {
      const t=a+length*i/n, c=cos(t), s=sin(t)
      for(let j=0;j<row;j++) {
        const [r,zz,nr,nz]=path[j]
        this.vertex(x+r*c,y+r*s,zz,nr*c,nr*s,nz,m,r)
        if(i>0 && j>0) {
          const k=offset+i*row+j
          this.indices.push(k-row-1,k-1,k,k-row-1,k,k-row)
        }
      }
    }
    if(length<TAU-.0001) {
      for(const side of [0,1]) {
        const t=a+side*length, c=cos(t), s=sin(t), d=side*2-1
        const base=this.positions.length/3
        this.vertex(x+c*(inner+outer)/2,y+s*(inner+outer)/2,z,-s*d,c*d,0,m,inner)
        path.forEach(([r,zz],j)=>{
          this.vertex(x+r*c,y+r*s,zz,-s*d,c*d,0,m,r)
          if(j) this.indices.push(base,base+j+side,base+j+1-side)
        })
      }
    }
    return this
  }

          append(g, m, x,y,z, rot=0) {
    const {position:p,normal:n}=g.attributes
    const start=this.positions.length/3, c=cos(rot), s=sin(rot)
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i)
      this.vertex(x+u*c-v*s,y+v*c+u*s,z+p.getZ(i),
        c*n.getX(i)-s*n.getY(i),c*n.getY(i)+s*n.getX(i),n.getZ(i),m,Math.hypot(u,v))
    }
    if(g.index) for(let i=0;i<g.index.count;i++) this.indices.push(start+g.index.getX(i))
    else for(let i=0;i<p.count;i++) this.indices.push(start+i)
    g.dispose()
    return this
  }

  plate(shape,z,h,m,b=.008,x=0,y=0,a=0,segments=12) {
    b=Math.min(b,h*.475)
    const geo=new ExtrudeGeometry(shape, {steps:1,depth:h-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1,curveSegments:segments})
    return this.append(geo,m,x,y,z-h/2+b,a)
  }

  wire(coords, radius, m, n=60, sides=8) {
    const curve=new CatmullRomCurve3(coords.map(p=>new Vector3(...p)))
    return this.append(new TubeGeometry(curve,n,radius,sides),m,0,0,0)
  }

  box(x,y,z,l,w,h,m,a=0,b=.003) {
    b=Math.min(l*.45,w*.45,h*.45,b)
    const u=l/2-b, v=w/2-b, sh=new Shape()
    sh.moveTo(-u,-v); sh.lineTo(u,-v); sh.lineTo(u,v); sh.lineTo(-u,v); sh.closePath()
    return this.plate(sh,z,h,m,b,x,y,a,1)
  }

  // Snow accumulates on the exposed arcs. Shape both lips so the deposit
  // can be seen in profile as the stones move apart.
  rime(r,angle,span,depth,m){
    const W=14,H=25
    const base=this.positions.length/3
    for(let i=0;i<=W;i++){
      const u=i/W,a=angle+u*span,ca=cos(a),sa=sin(a)
      for(let j=0;j<=H;j++){
        const v=j/H
        const ridge=.55+.19*sin(48*a+9*v)+.13*cos(83*a-14*v)+.067*sin(110*a+68*v)+.06*cos(445*a-108*v)
        const edge=Math.pow(sin(PI*v)*sin(PI*u),.22)
        const height=r-.028+depth*edge*ridge
        const z=-.99+1.93*v+.061*sin(61*a+v*1.1)
        this.vertex(ca*height,sa*height,z,ca,sa,0,m,height)
        if(i>0&&j>0){
          const k=base+i*(H+1)+j
          this.indices.push(k-H-2,k-1,k,k-H-2,k,k-H-1)
        }
      }
    }
    return this
  }

  bolt(x,y,z,r=.055, dark=false) {
    this.ring(.68*r,1.34*r,z,.024,rhodium,.006,x,y,0,TAU,20)
    this.ring(0,1.1*r,z+.01,.016,carbon,.003,x,y,0,TAU,20)
    this.ring(0,r,z+.025,.032,dark?carbon:silver,.009,x,y,0,TAU,20)
    this.box(x,y,z+.041,1.84*r,r*.23,.004,dark?silver:ink,8*x+7*y,0)
  }

  finish(material) {
    if(this.indices.length) {
      const geo=new BufferGeometry()
      geo.setAttribute('position',new Float32BufferAttribute(this.positions,3))
      geo.setAttribute('normal',new Float32BufferAttribute(this.normals,3))
      geo.setAttribute('paint',new BufferAttribute(new Uint8Array(this.paint),4,true))
      geo.setAttribute('surface',new Float32BufferAttribute(this.surface,4))
      geo.setIndex(this.indices)
      geo.computeBoundingSphere()
      this.add(new Mesh(geo,material))
      this.indices=[];this.positions=[];this.normals=[];this.surface=[];this.paint=[]
    }
    return this
  }
}


function repeat(n, f, offset=0) {
  for(let i=0;i<n;i++) f(i*TAU/n+offset,i)
}

function gear(p,r, teeth, spokes,m,h=.095) {
  const sh = new Shape(), pitch=TAU/teeth, d=Math.min(.075, pitch*r*.48)
  sh.moveTo(r-d,0)
  repeat(teeth,a=>{
    for(const [t,h] of [[.14,0],[.24,.24],[.31,.86],[.37,1],[.63,1],[.69,.86],[.76,.24],[.86,0],[1,0]])
      sh.lineTo(...polar(r-d+d*h,a+t*pitch))
  })
  sh.closePath()
  const w=TAU/spokes
  const rim=r*.87-d*.5, hub=r*.255
  repeat(spokes, a=>{
    const cut=new Path()
    cut.absarc(0,0,rim,a+.068,a+w-.068,false)
    cut.lineTo(...polar(hub,a+w-.185))
    cut.absarc(0,0,hub,a+w-.185,a+.185,true)
    cut.closePath()
    sh.holes.push(cut)
  })
  p.plate(sh,0,h,m,.004,0,0,0,6)
  p.ring(rim+.009,r-d*.96,h*.49,.011,bright,.004)
  p.ring(hub*.65,hub*1.1,h*.5,.02,rhodium,.006)
  p.ring(0,hub*.82,h*.65,.033,bright)
  p.ring(0,hub*.48,h*.8,.024,carbon)
  p.ring(0,hub*.32,h*.8+.01,.04,silver)
  if(r>.5) repeat(spokes,a=>{
    p.ring(0,.026,h*.5,.005,carbon,.002,...polar((rim+r-d)*.5,a),0,TAU,10)
  })
}

function pivot(p,x,y,z,r=.15) {
  p.ring(0,r*1.26,z,.045,rhodium,.008,x,y)
  p.ring(0,r*1.1,z+.031,.053,bright,.01,x,y)
  p.ring(.68*r,.91*r,z+.055,.02,carbon,.007,x,y)
  p.ring(0,.73*r,z+.069,.042,ruby,.02,x,y)
  p.ring(0,.27*r,z+.09,.018,bright,.008,x,y)
}

function bridge(p, points,z,h,m,b=.025) {
  const sh=new Shape()
  sh.moveTo(points[0][0],points[0][1])
  for(const [x,y,a,b,c,d] of points.slice(1)) {
    if(c!==undefined) sh.bezierCurveTo(x,y,a,b,c,d)
    else if(a!==undefined) sh.quadraticCurveTo(x,y,a,b)
    else sh.lineTo(x,y)
  }
  sh.closePath()
  p.plate(sh,z,h,m,b,0,0,0,18)
}

function barrel(p) {
  p.ring(2.06,2.52,0,.135,satin,.033)
  p.ring(2.49,2.54,.06,.044,bright)
  p.ring(2.22,2.45,-.099,.075,carbon)
  p.ring(1.86,2.47,-.172,.115,ivory,.034)
  p.ring(2.28,2.39,-.237,.023,bright)
  p.ring(1.82,1.92,-.118,.163,silver)
  p.ring(1.74,1.78,-.126,.04,bright)
  p.ring(.38,.57,-.115,.11,satin)
  const sh=new Shape()
  sh.moveTo(.4,-.052)
  sh.bezierCurveTo(.75,-.08,1.49,-.02,1.95,-.31)
  sh.lineTo(1.95,.31)
  sh.bezierCurveTo(1.5,.015,.71,.12,.4,.052)
  sh.closePath()
  repeat(6,a=>{
    p.plate(sh,-.12,.09,rhodium,.013,0,0,a)
    p.ring(2.15,2.45,.09,.07,ivory,.021,0,0,a+.02,PI/3-.055)
    p.bolt(...polar(2.29,a+.135),.13,.071)
    p.ring(2.38,2.48,.24,.235,silver,.017,0,0,a+.22,.31)
    p.ring(2.36,2.54,.38,.081,bright,.015,0,0,a+.2,.35)
    p.ring(2.335,2.55,.47,.13,shell,.017,0,0,a+.18,.39)
    p.ring(2.4,2.57,.58,.047,bright,.009,0,0,a+.17,.41)
  })
  repeat(90,a=>p.box(...polar(2.52,a),-.005,.048,.042,.076,rhodium,a,0))
}

function middle(p) {
  p.ring(2.21,2.36,-.21,.06,bright)
  p.ring(2.3,2.43,-.14,.095,carbon)
  p.ring(2.34,2.48,-.089,.054,silver)
  p.ring(2.44,2.46,-.022,.03,bright)
  repeat(3,(a,i)=>{
    const l=TAU/3
    p.ring(2.13,2.43,0,.145,ivory,.036,0,0,a+.12,l-.16)
    p.ring(2.11,2.14,.072,.022,silver,.007,0,0,a+.12,l-.16)
    p.ring(2.32,2.445,.1,.041,satin,.01,0,0,a+.21,l*.44)
    p.bolt(...polar(2.25,a+.25),.082,.054,true)
    p.bolt(...polar(2.264,a+l-.18),.082,.057)
    p.ring(2.37,2.395,.134,.016,bright,.008,0,0,a+1.32,.32)
    const [x,y]=polar(2.275,a+.81)
    p.ring(0,.115,.115,.07,silver,.008,x,y)
    p.ring(0,.058,.245,.31,rhodium,.007,x,y)
    p.ring(0,.09,.37,.09,satin,.013,x,y)
    if(i===1) p.ring(0,.096,.31,.019,vermilion,.004,x,y)
  },.11)
  // Ceramic train bridges follow the wheel pivots.
  bridge(p,[[2.15,.88],[1.76,.94,1.56,.67,1.58,.04],[1.55,-.34,1.18,-.34,1.1,-.04],
    [1.01,.36,.92,.79,.43,.84],[.04,.89,.06,1.29,.44,1.36],
    [1.14,1.48,1.5,1.25,1.88,1.32],[2.12,1.23,2.15,.88]],.105,.18,ivory)
  bridge(p,[[-2.25,.25],[-1.85,.16,-1.53,.28,-.92,.403],[-.64,.48,-.65,.78,-.94,.88],
    [-1.46,1.01,-1.25,1.54,-1.05,1.99],[-1.49,1.94,-1.85,1.48],
    [-1.69,1.05,-1.49,.62,-2.16,.72],[-2.29,.51,-2.25,.25]],.045,.17,satin)
  bridge(p,[[.11,-1.65],[.72,-1.62,1.19,-1.91,1.46,-1.72],[1.32,-1.38,1.22,-1.34,1.18,-1.06],
    [1.08,-.78,.78,-.8,.73,-1.09],[.56,-1.26,.32,-1.21,.14,-1.25],[-.075,-1.29,-.13,-1.57,.11,-1.65]],.02,.16,shell)
  pivot(p,1.32,.08,.2,.125)
  pivot(p,.45,1.08,.2,.125)
  pivot(p,-.98,.65,.133,.15)
  pivot(p,.97,-1.05,.11,.115)
  pivot(p,.14,-1.45,.11,.095)
  p.bolt(-1.48,.619,.13,.06)
  p.bolt(1.58,1.132,.2,.078)
  p.bolt(1.003,-1.49,.109,.066,true)
  p.bolt(-1.46,1.45,.136,.07,true)
}

const bx=-.76, by=-.73
function escapement(p) {
  p.ring(.862,.954,0,.092,silver,.013)
  p.ring(.796,.829,0,.04,rhodium,.009)
  p.ring(.905,.921,.046,.006,carbon,.002)
  repeat(18,(a,i)=>{
    if(i%3===0) {
      p.ring(.804,.958,.062,.047,satin,.007,0,0,a-.09,.18,7)
      p.bolt(...polar(.875,a),.086,.034)
    } else p.box(...polar(.873,a),.047,.048,.025,.02,bright,a,0)
  })
  repeat(3,a=>p.box(...polar(.49,a),-.012,.811,.085,.062,silver,a,.012))
  p.ring(0,.19,.015,.09,satin)
  p.ring(.133,.169,.065,.016,bright)
}

function spring(p) {
  const spiral =[]
  for(let i=0;i<=300;i++) {
    const a=TAU*8*i/300, r=.14+.612*i/300
    spiral.push([...polar(r,a),0])
  }
  p.wire(spiral,.012,carbon,380,6)
  p.ring(0,.104,0,.33,silver)
  pivot(p,0,0,.17,.1)
}

function chapter(p) {
  p.ring(2.13,2.48,0,.158,ivory,.034)
  p.ring(2.164,2.447,.079,.005,dial,.001)
  p.ring(2.482,2.501,-.006,.095,bright,.009)
  p.ring(2.44,2.505,-.062,.019,rhodium,.004)
  p.ring(2.074,2.147,-.045,.045,silver,.009)
  p.ring(2.091,2.132,.005,.066,satin,.008)
  p.ring(2.02,2.044,.053,.026,bright,.01)
  p.ring(2.315,2.48,-.119,.061,silver,.015)
  p.ring(2.333,2.459,-.169,.04,carbon,.008)
  p.ring(2.394,2.51,-.196,.03,bright,.007)
  repeat(83,(angle,i)=>{
    const a=PI-angle
    if(i%10===0 && i!==80) {
      p.box(...polar(2.102,a),.105,.198,.06,.061,bright,a,.012)
      p.box(...polar(2.102,a),.137,.173,.036,.007,i?ink:vermilion,a,.002)
    } else p.box(...polar(2.213,a),.095,i===82?.118:.085,.018,.016,i===82?vermilion:ink,a,0)
  },PI/2)
  repeat(4,(a,i)=>{
    p.ring(2.478,2.54,-.007,.122,satin,.014,0,0,a,.13,10)
    p.bolt(...polar(2.496,a+.065),.064,.029,i%2===0)
  },.274)
}

function hand(p) {
  bridge(p,[[-.51,.039],[-.51,-.039],[.16,-.026],[2.825,-.009],[2.97,0],[2.825,.009],[.16,.026]],0,.035,vermilion,.004)
  p.ring(.07,.121,.001,.04,vermilion,.009,-.51,0)
  p.ring(0,.153,.015,.095,bright,.015)
  p.ring(0,.119,.065,.04,carbon,.007)
  p.ring(0,.083,.09,.028,vermilion)
  p.ring(0,.041,.105,.031,bright)
}

export function movement(root, material, glass, anchors) {
  const rear=new Part(root)
  barrel(rear)
  rear.finish(material)
  const train=new Part(root)
  const wheels =[]
  // Axles span the train. Adjacent gears turn in opposite directions.
  const layout =[
    [-.98,.65,-.24,.923,66,8,silver],[.45,1.08,-.24,.627,44,6,satin],
    [1.32,.08,-.24,.756,54,7,rhodium],[.97,-1.05,-.24,.508,36,6,silver],
    [.14,-1.45,-.24,.478,34,5,satin],[bx,by,-.335,.76,54,8,rhodium],
    [0,0,-.061,.554,40,5,silver],[1.341,.079,-.055,.327,19,4,silver],
    [-.98,.65,-.065,.312,21,5,rhodium],[-.147,1.596,-.412,.536,38,7,silver],
    [-1.52,-.126,-.08,.345,24,5,satin]
  ]
  layout.forEach(([x,y,z,r,teeth,spokes,m],i)=>{
    const wheel=new Part(train,x,y,z)
    gear(wheel,r,teeth,spokes,m)
    wheel.finish(material)
    wheels.push({wheel,rate:(i%2===0?1:-1)*4.7/teeth})
    train.ring(0,.072,-.225,.636,bright,.007,x,y)
    if(i<5) {
      train.ring(.092,.167,z-.1,.073,carbon,.009,x,y)
      train.ring(0,.117,z+.076,.091,satin,.012,x,y)
    }
  })
  middle(train)
  train.finish(material)
  const balance=new Part(root,bx,by), wheel=new Part(balance)
  escapement(wheel)
  wheel.finish(material)
  const coil=new Part(balance,0,0,.116)
  spring(coil)
  coil.finish(material)
  balance.ring(.947,1,.028,.052,bright,.01,0,0,.45,4.7)
  bridge(balance,[[-1.48,.003],[-1.17,.09,-.681,.13,-.17,.125],[-.07,.108,-.07,-.089,-.197,-.101],
    [-.57,-.069,-.93,-.079,-1.22,-.274],[-1.38,-.206,-1.48,.003]],.25,.089,[0xdbdddf,.77,.345,1,2],.013)
  balance.bolt(-1.25,-.06,.295,.064)
  balance.ring(0,.082,-.18,.79,rhodium,.01,-1.25,-.06)
  balance.ring(0,.112,.187,.055,bright,.011,-1.25,-.06)
  // Regulating index and a fine adjustment scale on the balance cock.
  balance.ring(.261,.396,.251,.071,satin,.012,0,0,2.29,1.58)
  for(let i=0;i<=20;i++){
    const angle=2.36+i*.072
    balance.box(...polar(.335,angle),.287,i%5===0?.077:.043,.006,.003,ink,angle,0)
  }
  balance.box(...polar(.3,2.815),.3,.238,.028,.018,vermilion,2.815)
  balance.ring(.124,.202,.279,.043,bright,.01)
  balance.ring(.178,.185,.301,.005,carbon,.002)
  balance.ring(.16,.168,.301,.005,rhodium,.002)
  balance.finish(material)
  const spindle=new Part(root)
  spindle.ring(0,.086,.2,1.64,bright)
  spindle.ring(0,.23,.073,.245,carbon)
  spindle.ring(.086,.265,.182,.098,silver,.019)
  spindle.ring(.082,.19,.26,.061,ivory)
  spindle.ring(0,.142,.617,.12,silver)
  spindle.ring(.082,.185,.705,.054,bright)
  for(let i=0;i<5;i++)spindle.ring(.079,.119,.359+.034*i,.022,rhodium,.004)
  spindle.finish(material)
  const face=new Part(root)
  chapter(face)
  face.finish(material)
  const lens=new Part(face)
  lens.ring(1.67,2.126,-.028,.051,crystal,.012)
  lens.finish(glass)
  const needle=new Part(root)
  hand(needle)
  needle.finish(material)
  const bezel=new Part(root)
  bezel.ring(2.604,2.643,0,.038,bright,.011)
  bezel.ring(2.669,2.686,.009,.017,silver,.005,0,0,1.6,4.01)
  repeat(12,(a,i)=>{
    bezel.ring(2.592,2.652,.01,.054,i===3?vermilion:rhodium,.009,0,0,a-.029,.058,6)
  })
  bezel.finish(material)
  const casing=new Part(root)
  repeat(3,(a,i)=>{
    const len=[1.49,1.78,1.32][i]
    casing.ring(2.488,2.615,-.444,.342,ivory,.036,0,0,a,len)
    casing.ring(2.522,2.627,-.647,.051,bright,.012,0,0,a+.013,len-.026)
    casing.ring(2.55,2.625,-.686,.029,carbon,.007,0,0,a+.031,len-.062)
    casing.ring(2.538,2.589,-.23,.04,silver,.009,0,0,a+.027,len-.054)
    for(const f of [.07,len-.07]) casing.bolt(...polar(2.551,a+f),-.277,.037)
    casing.ring(2.491,2.568,-.471,.257,silver,.01,0,0,a+len+.138,.186)
  },.15)
  casing.finish(material)
  // Three threaded guide pins lift off the posts when the dial separates.
  const pins=new Part(root)
  repeat(3,a=>{
    const [x,y]=polar(2.275,a)
    pins.ring(0,.044,-.1,.38,silver,.007,x,y,0,TAU,20)
    pins.ring(0,.086,.091,.065,satin,.008,x,y,0,TAU,22)
    pins.ring(.035,.089,.056,.016,bright,.004,x,y,0,TAU,22)
    pins.box(x,y,.124,.138,.016,.004,carbon,a,0)
    for(let i=0;i<6;i++)pins.ring(.039,.052,-.267+.023*i,.012,rhodium,.003,x,y,0,TAU,16)
  },.92)
  pins.finish(material)
  const satellites=new Part(root)
  satellites.ring(2.74,2.754,-.58,.016,silver,.006,0,0,-2.5,4.78)
  satellites.ring(2.788,2.796,-.621,.012,rhodium,.004,0,0,-1.9,1.87)
  satellites.finish(material)
  for (const [part,x,y,z] of [[face,-1.45,1.58,.1],[casing,2.43,-.78,-.31],[balance,0,0,.36],[balance,.68,.59,.05],[balance,-1.25,-.06,.31],[rear,-1.95,.7,0]]) {
    const node=new Group()
    node.position.set(x,y,z)
    part.add(node)
    anchors.push(node)
  }
  // Outer, frost-covered voussoirs follow the pointer before peeling off the dial.
  const rock =[0x9ca7b4,.31,.79,0,3]
  const lit =[0xe7f7ff,.2,.1,0,4]
  const outer =[]
  repeat(41,(a,i)=>{
    const block=new Part(root)
    const pitch=TAU/41
    const radius=2.93+.047*sin(7*a)+.027*cos(13*a)
    block.ring(2.62,radius,-.08,1.76,rock,.067,0,0,a,pitch-.008,14)
    block.ring(2.71,radius-.028,.79,.112,rock,.028,0,0,a+.006,pitch-.018,10)
    block.ring(2.667,2.699,.814,.037,lit,.008,0,0,a+.007,pitch-.022,10)
    block.ring(radius-.008,radius+.017,-.62,.056,satin,.008,0,0,a,pitch-.01,11)
    block.ring(radius-.008,radius+.018,.46,.046,silver,.008,0,0,a,pitch-.01,11)
    if(i%3===0)block.bolt(...polar(2.806,a+.074),.844,.055,true)
    else block.box(...polar(2.819,a+.073),.846,.104,.012,.007,carbon,a+.073)
    const capacity=sin(a+.29)
    if(capacity>.18)block.rime(radius,a-.012,pitch+.015,.39*capacity**1.5,[0xf4f8ff,.02,.72,0,5])
    block.finish(material)
    outer.push(block)
  })
  const halo=new Part(root)
  halo.ring(2.564,2.648,.56,.11,lit,.014)
  halo.ring(2.52,2.562,.58,.055,rhodium,.014)
  halo.ring(2.53,2.73,-.51,1.1,carbon,.025)
  halo.finish(material)
  for(const i of [5,13,19,1]){
    const node=new Group()
    node.position.set(...polar(2.805,(i+.5)*TAU/41),.86)
    outer[i].add(node)
    anchors.push(node)
  }
  return function pose(t,phase,energy,hover,mobile,aim,hold) {
    const lift=MathUtils.smoothstep(phase,0,.47)
    outer.forEach((block,i)=>{
      const a=TAU*(i+.5)/outer.length
      const strength=hover*Math.exp(5*(cos(a-aim)-1))
      const weight=.82+.18*sin(17*a)
      const gap=(.044+1.15*strength+hold*.62+lift*1.72+MathUtils.smoothstep(phase,.48,.96)*6)*weight
      block.position.set(gap*cos(a),gap*sin(a),.42*strength+lift*(sin(7*a)*.52-.32))
      block.rotation.z=lift*.146+.018*strength
      block.rotation.x=.047*cos(7*a)*(lift+hold)
    })
    halo.position.z=-lift*.92
    const open=MathUtils.smoothstep(phase,0,.82)
    const travel=MathUtils.smoothstep(phase,.16,1)
    const vibration=.027*energy
    const separate=MathUtils.smoothstep(phase,.1,.452)*(1-MathUtils.smoothstep(phase,.5,.88))
    rear.position.z=-.947-1.42*open
    rear.rotation.z=-.195*open-.017*t
    train.position.z=-.12-.44*open+.295*separate
    for(const {wheel,rate} of wheels) wheel.rotation.z=t*rate
    balance.position.z=.2+.23*travel+vibration+.856*separate
    balance.rotation.z=.35*separate
    balance.position.x=bx+.21*separate
    wheel.rotation.z=.24*t
    coil.rotation.z=.047*t
    const exit=MathUtils.smoothstep(phase,.37,.98)
    const throwDistance=exit*(mobile?10:4.6)
    pins.position.z=.462+open*1.53+throwDistance
    pins.visible=phase<.88
    face.position.z=.797+open*1.71+travel*1.3+hover*.163+vibration+throwDistance
    face.rotation.z=.23*open
    bezel.position.z=1.124+2.6*open+travel*1.9+.23*hover+2*vibration+throwDistance
    bezel.rotation.z=-.041*t+open*.83
    needle.position.z=1.023+open*1.87+travel*1.56+hover*.111+vibration+throwDistance
    needle.rotation.z=PI/2-(12+t)*TAU/83
    casing.position.z=-open*.62+.018*energy
    casing.rotation.z=.029*t-.54*open
    satellites.position.z=-1.24*open
    satellites.rotation.z=-.031*t
    satellites.rotation.x=.14+.075*sin(t*.23)+travel*.62
    satellites.rotation.y=.041*cos(t*.256)-.41*open
  }
}

let seed = 1783
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const data = Uint8Array.from({ length: 256 * 256 * 4 }, () => rnd() * 256)
export const randomField = new DataTexture(data, 256, 256)
randomField.wrapS = randomField.wrapT = RepeatWrapping
randomField.magFilter = LinearFilter
randomField.minFilter = LinearMipmapLinearFilter
randomField.generateMipmaps = true
randomField.needsUpdate = true

function engrave() {
  const c = document.createElement('canvas')
  const s = (c.width = c.height = 2048)
  const g = c.getContext('2d')
  g.fillStyle = 'white'
  g.fillRect(0, 0, s, s)
  g.fillStyle = '#242624'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '600 55px Arial'
  g.translate(s / 2, s / 2)
  for (let i = 0; i < 332; i++) {
    const major = i % 40 === 0 && i !== 320
    const w = major ? 8 : i % 4 === 0 ? 5 : 3
    g.fillStyle = i === 0 ? '#ee2f0e' : '#101214'
    g.fillRect(-w / 2, -994, w, major ? 17 : i % 4 === 0 ? 14 : 9)
    if (major) g.fillText(i === 0 ? '83' : String(i / 4), 0, -948)
    g.rotate((Math.PI * 2) / 332)
  }
  g.fillStyle = '#444440'
  g.font = '500 108px "IBM Plex Mono",monospace'
  g.fillText('17:83', 0, 0)
  const map = new CanvasTexture(c)
  map.anisotropy = 4
  return map
}

// The pass shares light space and weather with the bay.
const vertexShader=`attribute vec4 paint;
attribute vec4 surface;
uniform mat4 lightMatrix;
varying vec3 vNormal, vPosition, vLight, vLocal;
varying vec4 vColor, vSurface;
void main(){
  vec4 world = modelMatrix * vec4(position,1.);
  vNormal=normalize(mat3(modelMatrix)*normal);
  vLocal=position;
  vPosition=world.xyz;
  vLight=(lightMatrix*world).xyz*.5+.5;
  vSurface=surface;
  vColor=paint;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`
const fragmentShader=`uniform sampler2D shadows;
uniform sampler2D imprint;
uniform vec3 source;
uniform float pulse,opening,wind;
uniform sampler2D randomField;
uniform vec3 glint;
varying vec3 vNormal, vPosition, vLight, vLocal;
varying vec4 vColor, vSurface;

float grain(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}

// A white cyclorama with strips of black flagging and three area lights.
// Analytic soft edges keep the highlights sharp at macro distances.
vec3 studio(vec3 d, float r) {
  float blur=.008+.82*r*r;
  float y=d.y+.125*d.x-.13*d.z;
  float floorLight=1.-smoothstep(-.4-blur,-.018+blur,y);
  vec3 env=mix(vec3(.014,.016,.018),vec3(.51,.514,.52),floorLight);
  env+=vec3(.31,.33,.36)*smoothstep(.05-blur,.77+blur,y);
  float x=d.x+.27*d.z;
  float card=1.-smoothstep(.23-blur,.31+blur,abs(x+.88));
  env+=vec3(1.3,1.32,1.34)*card*smoothstep(-.48-blur,.34+blur,d.y);
  float strip=1.-smoothstep(.056-blur*.45,.072+blur,abs(x-.52));
  env+=vec3(2.4,2.38,2.34)*strip*smoothstep(-.23-blur,.22+blur,y);
  env+=1.51*smoothstep(.89-blur,.93+blur,d.y-.16*d.z);
  env*=1.-.88*(1.-smoothstep(.057-blur*.45,.09+blur,abs(d.z+.21)))*smoothstep(.4,.77,d.y);
  env+=.47*(1.-smoothstep(.085-blur*.36,.102+blur,abs(d.y+.49)));
  env*=1.-.87*(1.-smoothstep(.043-blur*.32,.094+blur,abs(d.y+.62)));
  env*=1.-.94*(1.-smoothstep(.105-blur*.51,.136+blur,abs(d.z+.493)))*smoothstep(-.58,.55,d.x);
  env+=vec3(.88,.9,.95)*(1.-smoothstep(.041-blur*.3,.052+blur,abs(y+.28)))*smoothstep(.1,.8,d.z);
  env*=1.-.9*(1.-smoothstep(.097-blur*.3,.13+blur,abs(x-.03)))*smoothstep(-.56,-.44,d.y);
  return env;
}

float visibility(float nDotL){
  if(vLight.x<0. || vLight.x>1. || vLight.y<0. || vLight.y>1.) return 1.;
  float bias=.00039+.00053*(1.-nDotL);
  float phase=1.23;
  vec2 dir=vec2(cos(phase),sin(phase));
  float shade=0.;
  float gap=0.;
  for(int i=0;i<8;i++){
    dir=mat2(-.737,.676,-.676,-.737)*dir;
    float block=textureLod(shadows,vLight.xy+dir*(float(i)+1.)*.0025,0.).r;
    gap+=max(0.,vLight.z-block);
  }
  float radius=clamp(gap*.023,.0012,.012);
  for(int i=0;i<20;i++){
    dir=mat2(-.737,.676,-.676,-.737)*dir;
    vec2 uv=vLight.xy+dir*radius*sqrt((float(i)+.5)/20.);
    float dz=vLight.z-textureLod(shadows,uv,0.).r;
    shade+=smoothstep(bias,bias+.0016+radius*.24,dz);
  }
  return 1.-shade/20.;
}

void main(){
  vec3 n=normalize(vNormal);
  vec3 eye=normalize(cameraPosition-vPosition);
  bool rock=vColor.a>.01 && vColor.a<.014;
  bool lit=vColor.a>.014 && vColor.a<.018;
  bool crust=vColor.a>.018;
  vec2 q=vLocal.xy+vLocal.z*vec2(.31,.67);
  vec3 ice=texture2D(randomField,q*.029).xyz-.5;
  ice+=.71*(texture2D(randomField,q*.144+ice.xy*.004).xyz-.5);
  ice+=.54*(texture2D(randomField,q*.498).xyz-.5);
  if(crust)n=normalize(cross(dFdx(vPosition),dFdy(vPosition))+.38*n);
  float snow=smoothstep(.15,.83,n.y+.49*ice.z+.13*((vPosition.y-13.12)/1.2))*(1.-opening*.81);
  float metal=vSurface.x, rough=vSurface.y;
  rough+=rock?.12:snow*.22;
  n=normalize(n+ice*(rock?.33:.012+snow*.16));
  vec3 color=vColor.rgb;
  if(vColor.w>.001 && vColor.w<.006 && vLocal.z>.077) color*=texture2D(imprint,vLocal.xy/5.+.5).rgb;
  if(vColor.w>.006 && vColor.w<.01 && vLocal.z>.294) color*=texture2D(imprint,(vLocal.xy+vec2(.73,-.032))/2.95+.5).rgb;
  float random=grain(gl_FragCoord.xy);
  float brush=grain(vec2(floor(vSurface.w*1240.),13.));
  float groove=vSurface.z*(brush-.5);
  rough+=groove*.07;
  vec3 refl=reflect(-eye,n);
  float fres=pow(max(0.,1.-max(0.,dot(n,eye))),4.);
  vec3 chrome=studio(refl,rough);
  vec2 spot=(vPosition.xy-glint.xy)*vec2(1.48,.84);
  float shine=1.6*glint.z*exp(-dot(spot,spot)*1.47);
  chrome+=vec3(.31,.296,.285)*shine;
  #ifdef LENS
    vec3 glass=mix(color*.93,chrome,.24+.53*fres);
    gl_FragColor=vec4(glass,.33+fres*.57);
    return;
  #endif
  float ndl=max(0.,dot(n,source));
  float shadow=visibility(ndl);
  float bounce=clamp(.54+n.y*.29+.08*n.z,0.,1.);
  vec3 illumination=vec3(.377,.389,.405)+bounce*.318+vec3(1.,.994,.97)*(.103+.235*ndl)*shadow;
  vec3 porcelain=color*illumination;
  vec3 metalColor=color*(sqrt(chrome)*.86+.028+rough*.22+groove*.079);
  metalColor*=mix(.45,1.,shadow);
  porcelain+=chrome*(fres*.18+.019)+shine*.11;
  vec3 col=mix(porcelain,metalColor,metal);
  float spec=max(dot(refl,source),0.);
  col+=(.32+.35*metal)*pow(spec,14./(rough+.12))*shadow;
  if(color.r-color.b>.48) {
    if(color.r<.9) col=vec3(.39,.012,.008)+vec3(.41,.016,.003)*ndl+chrome*.084+vec3(.22,.011,.002)*pulse;
    else col+=vec3(.17,.015,0.)*(1.+pulse*.87);
  }
  col+=(random-.5)*(.009+.032*vSurface.z);
  // Roll off the highlights on the broad faces, retain the specular edge.
  col=min(col,vec3(.872))+.128*(1.-exp(-max(vec3(0.),col-.872)*7.8));
  vec3 frost=vec3(.69,.763,.856)*(.47+.27*n.y+.37*ndl*shadow+.14*ice.z)+.058*fres;
  col*=mix(vec3(.612,.654,.731),vec3(.896,.851,.824),opening);
  col+=vec3(.048,.074,.115)+vec3(.13,.144,.139)*pow(max(0.,dot(n,source)),3.)*shadow;
  col+=vec3(.063,.137,.214)*(.31+wind*.73)*exp(-abs(length(vLocal.xy)-2.57)*6.);
  col=mix(col,frost,snow*.86);
  if(rock)col=mix(col,frost,.47)+ice.r*.104;
  if(crust)col=frost*.886+.057*ice.x;
  if(lit)col=vec3(.83,.938,1.)+wind*.22;
  if(color.r-color.b>.48)col=mix(col,vec3(.94,.25,.085)*(.68+.32*shadow),.77);
  float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.);
  col+=rim*max(n.x+.24,0.)*vec3(.18,.212,.244)*shadow;
  col=mix(col,(col-.47)*1.23+.455,.82);
  col+=vec3(.18,.271,.359)*(.1+wind+.13*pulse)*exp(-abs(length(vLocal.xy)-2.57)*4.);
  col*=1.-.27*(1.-opening)*(1.-smoothstep(-1.41,-.54,((vPosition.y-13.12)/1.2)));
  col=min(vec3(.754),col)+.172*(1.-exp(-max(vec3(0.),col-.754)*5.81));
  float copper=pow(1.-abs(dot(n,eye)),2.)*smoothstep(.15,.83,n.x+.51*n.y);
  col+=vec3(.39,.166,.032)*copper*(.58+opening);
  col+=vec3(.27,.094,.033)*exp(-abs(length(vLocal.xy)-2.57)*15.)*(.46+.33*pulse+wind);
  col*=1.-.11*opening;
  float range=smoothstep(23.,86.,length(cameraPosition-vPosition));
  float band=exp(-abs(length(vLocal.xy)-2.57)*7.);
  col+=range*(vec3(.18,.28,.35)*band+.09*rim);
  col=mix(col,vec3(.29,.397,.49),range*.38);
  gl_FragColor=vec4(col,1.);
}
`
export function createWatch(shared){
  const group=new Group(),anchors=[]
  const glint=new Vector3()
  const uniforms={
    lightMatrix:shared.lightSpace,shadows:shared.occlusion,
    imprint:{value:engrave()},randomField:{value:randomField},
    source:{value:new Vector3(.5,.8,.42).normalize()},
    pulse:shared.sound,opening:{value:0},wind:{value:0},glint:{value:glint}
  }
  const metal=new ShaderMaterial({vertexShader,fragmentShader,uniforms})
  const glass=new ShaderMaterial({vertexShader,fragmentShader,uniforms,
    transparent:true,depthWrite:false,defines:{LENS:1}})
  const pose=movement(group,metal,glass,anchors)
  group.position.y=5.72
  group.scale.setScalar(1.18)
  const halo=new Mesh(new PlaneGeometry(8.4,8.4),new ShaderMaterial({
    uniforms,transparent:true,blending:AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 p; void main(){
      p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 p;uniform float wind,opening;
    void main(){
      float d=abs(length(p)-2.57);
      float rim=.22*exp(-d*13.)+.32*exp(-d*3.4)+.08*exp(-d*1.7);
      float sun=exp(-length(p-vec2(.51,2.52))*2.8);
      gl_FragColor=vec4(1.,.51,.231,(rim*(.42+wind*.83)+sun*(.29+wind*.6))*(1.-opening));
    }`
  }))
  halo.position.z=1.16
  group.add(halo)
  const lens=[]
  group.traverse(o=>{if(o.material===glass||o===halo)lens.push(o)})
  function animate(t,phase,over,aim,hold,point,portrait){
    group.rotation.set(-.26-.17*phase,-.99+.37*phase+.33*(1.-MathUtils.smoothstep(shared.travel.value,.04,.78)),.21-.82*phase,'ZYX')
    group.position.y=5.72+.21*hold
    glint.set(point.x,point.y,over)
    uniforms.wind.value=.76*hold+(.5-.24*hold)*over
    uniforms.opening.value=MathUtils.smoothstep(phase,0,.82)
    pose(t,phase,shared.sound.value,over,portrait,aim-group.rotation.z,hold)
  }
  return {group,anchors,animate,lens}
}
