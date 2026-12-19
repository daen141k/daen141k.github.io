import * as T from './assets/three.js'

// The front is printed once. Red encodes the raised mark, green the
// lettering and blue the fine rules. All the light moves in object space.
const ratio=.71
const finishes=[
  [.112,.101,.135,0], [.918,.819,.68,1], [.29,.204,.208,0],
  [.676,.218,.088,0], [.18,.126,.184,0], [.817,.66,.468,1], [.126,.119,.149,0]
]
const identifiers={Lostik:'L',FunPay:'FP','guns.lol':'G'}
async function print(link,index,total){
  const name=link.firstChild.textContent,handle=link.children[1].textContent
  const page=document.createElement('canvas')
  page.width=768;page.height=1080
  const ink=page.getContext('2d')
  const glyph=identifiers[name]||name[0]
  const monogram=()=>{
    ink.fillStyle='red'
    ink.textAlign='center'
    ink.font='400 226px unbounded, sans-serif'
    ink.fillText(glyph,384,618,316)
  }
  if(identifiers[name])monogram()
  else{
    try{
      const data=await fetch('assets/icons/'+name.toLowerCase()+'.svg')
      if(!data.ok)throw Error(data.status)
      const glyphs=new DOMParser().parseFromString(await data.text(),'image/svg+xml').querySelectorAll('path')
      ink.save()
      ink.translate(208,364);ink.scale(352/24,352/24)
      ink.fillStyle='red'
      for(const path of glyphs)ink.fill(new Path2D(path.getAttribute('d')))
      ink.restore()
    }catch{monogram()}
  }
  ink.fillStyle='#00ff00'
  ink.textAlign='left'
  ink.font='400 81px unbounded, sans-serif'
  ink.fillText(name,52,134,555)
  ink.font='400 42px ibm-plex-mono, monospace'
  ink.fillText(handle,56,1000,470)
  ink.textAlign='right'
  ink.font='400 31px ibm-plex-mono, monospace'
  ink.fillText(String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0'),704,997)
  ink.strokeStyle='#00ff00'
  ink.lineWidth=7
  ink.beginPath()
  ink.moveTo(648,133);ink.lineTo(707,74);ink.lineTo(707,130)
  ink.moveTo(707,74);ink.lineTo(651,74)
  ink.stroke()
  ink.fillStyle='#0000ff'
  ink.fillRect(56,198,656,2)
  ink.fillRect(56,883,656,2)
  // 83 scale divisions follow the same spacing as the watch dial.
  ink.translate(384,540)
  for(let i=0;i<83;i++){
    ink.fillRect(-1.6,-307,3.2,i%5===0?24:10)
    ink.rotate(2*Math.PI/83)
  }
  const plate=new T.CanvasTexture(page)
  plate.anisotropy=4
  return plate
}

const vertexShader=`
  varying vec3 vLocal,norm,eye;
  void main(){
    vLocal=position;
    norm=normalMatrix*normal;
    vec4 view=modelViewMatrix*vec4(position,1.);
    eye=-view.xyz;
    gl_Position=projectionMatrix*view;
  }
`
const fragmentShader=`
  uniform vec4 enamel;
  uniform sampler2D ink;
  uniform float focus,lift,beat,falloff,lettering;
  varying vec3 vLocal,norm,eye;
  float grain(vec2 p){
    vec3 n=fract(vec3(p.xyx)*.1031);
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
  }
  void main(){
    vec3 n=normalize(norm);
    vec3 ray=normalize(eye);
    vec3 r=reflect(-ray,n);
    vec2 p=vLocal.xy;
    vec2 uv=p/vec2(.71,1.)+.5;
    vec3 stamp=texture2D(ink,uv).rgb;
    float angle=atan(p.y,p.x);
    float d=length(p);
    float bright=enamel.a;
    float scratch=grain(floor(p*vec2(102.,2900.)));
    float rough=grain(floor(p*1800.));
    float spec=pow(max(0.,1.-abs(r.x+.47*r.y+.31)),4.);
    float soft=pow(max(0.,1.-abs(r.y-.13)),4.);
    float plume=.5+.5*sin(r.x*5.2+r.y*3.+.15*sin(angle*2.));
    vec3 light=vec3(1.,.823,.614);
    vec3 paper=enamel.rgb*(.82+.15*soft+.06*scratch);
    paper+=vec3(.118,.066,.042)*spec+.022*plume+(.041*rough-.02);
    // Concentric lathe marks, with the pitch filtered at grazing angles.
    float ring=abs(d-.238);
    float stepSize=fwidth(d);
    float groove=cos(d*1440.)*(1.-smoothstep(.0012,.0038,stepSize));
    float polish=pow(abs(cos(angle-r.x*2.4+r.y*.7)),7.);
    float edge=1.-smoothstep(.023,.024+stepSize,ring);
    vec3 metal=vec3(.52,.338,.239)+light*(.202*plume+.32*polish+.104*groove+.17*spec);
    vec3 type=mix(vec3(.997,.929,.813),vec3(.091,.059,.089),bright);
    vec3 c=paper;
    c+=light*.047*groove*(1.-smoothstep(.19,.21,d));
    c=mix(c,metal,edge*(.47+.41*polish));
    c+=light*(.46+.33*spec)*exp(-abs(ring-.023)*580.);
    c=mix(c,type,stamp.b*.62);
    float rim=texture2D(ink,uv+vec2(.003,.004)).r-texture2D(ink,uv-vec2(.003,.004)).r;
    float shadow=texture2D(ink,uv+vec2(-.008,.011)).r;
    vec3 foil=mix(vec3(.913,.793,.672),vec3(.18,.087,.073),bright);
    foil+=light*(.14*plume+.21*spec+.22*polish+.054*scratch)*(.91-.65*bright);
    c*=1.-.56*shadow;
    c=mix(c,foil,stamp.r);
    c+=light*rim*.47;
    c=mix(c,type,stamp.g*lettering);
    c+=spec*light*(.041+lift*.092);
    c+=exp(-abs(d-.263)*290.)*vec3(1.,.299,.051)*(.47+beat*.24+lift*.62);
    if(vLocal.z<.0168)c=metal*(.38+.54*abs(n.y)+.4*spec);
    c*=.644+.356*focus;
    gl_FragColor=vec4(c*(1.-falloff*.36),1.);
  }`

export function makePasses(renderer,links){
  const layer=new T.Scene(),lens=new T.PerspectiveCamera()
  const path=new T.Shape()
  const w=ratio/2,h=.5,b=.032
  path.moveTo(-w+b,h)
  path.lineTo(w-b,h);path.quadraticCurveTo(w,h,w,h-b)
  path.lineTo(w,-h+b);path.quadraticCurveTo(w,-h,w-b,-h)
  path.lineTo(-w+b,-h);path.quadraticCurveTo(-w,-h,-w,-h+b)
  path.lineTo(-w,h-b);path.quadraticCurveTo(-w,h,-w+b,h)
  const geometry=new T.ExtrudeGeometry(path,{depth:.014,bevelSize:.004,bevelThickness:.004,bevelSegments:4,curveSegments:9})
  const holder=document.querySelector('#passes')
  const objects=links.map((link,i)=>{
    const uniforms={
      enamel:{value:new T.Vector4(...finishes[i])},ink:{value:null},
      focus:{value:0},falloff:{value:0},lettering:{value:0},lift:{value:0},beat:{value:0}
    }
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms}))
    layer.add(mesh)
    return {link,mesh,uniforms}
  })
  const ready=Promise.all(['unbounded','ibm-plex-mono'].map(f=>document.fonts.load('400 42px '+f,'Telegram 017'))).catch(()=>{}).then(()=>
    Promise.all(objects.map(async({link,uniforms},i)=>{uniforms.ink.value=await print(link,i,objects.length)}))
  )
  // Project the same faces back into a narrow band of broken reflections.
  const mirror=new T.WebGLRenderTarget(1,1)
  const waterline=new T.Scene()
  const ripples={sheet:{value:mirror.texture},time:{value:0},line:{value:0},fade:{value:0}}
  const reflections=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms:ripples,
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D sheet;
      uniform float time,line,fade;
      void main(){
        float y=line-v.y;
        if(y<=0.)discard;
        float drift=sin(v.x*8.+time)*3.+sin(v.y*72.+time*.8);
        float a=sin(y*293.+drift)+.64*sin(y*631.-1.4*time+drift*2.);
        vec2 st=vec2(v.x+a*(.005+y*.044),line+y*1.72+.038*a);
        vec3 c=texture2D(sheet,st).rgb;
        float light=smoothstep(.04,.31,c.r);
        gl_FragColor=vec4(c,fade*light*.25*exp(-y*10.)*smoothstep(.0,.034,y));
      }
    `
  }))
  reflections.frustumCulled=false
  waterline.add(reflections)
  const clearColor=new T.Color()
  let width=0,height=0,depth,unit
  function resize(w,h){
    width=w;height=h
    unit=Math.min(.554*h,.907*w)
    depth=h*1.52
    mirror.setSize(Math.min(w,700),Math.min(h,476))
    ripples.line.value=.529-.538*unit/h
    lens.position.z=depth
    lens.near=1;lens.far=depth*4
    lens.aspect=w/h
    lens.fov=360/Math.PI*Math.atan(.5*h/depth)
    lens.updateProjectionMatrix()
    holder.style.perspective=depth+'px'
    holder.style.setProperty('--pass-size',unit+'px')
    for(const {mesh} of objects)mesh.scale.setScalar(unit)
  }
  function render(w,h,state,reveal,x,y,t,dt){
    if(w!==width||h!==height)resize(w,h)
    const n=objects.length
    const retreat=(1-reveal)*depth*.858
    const origin=h*.042*reveal
    for(const [i,{mesh,link,uniforms}] of objects.entries()){
      // The visible profile and the keyboard/pointer target use the same
      // perspective, rotation and centre. No screen-space hit rectangles.
      const offset=T.MathUtils.euclideanModulo(i-state.slide+n*.5,n)-n*.5
      const d=Math.abs(offset)
      const focus=Math.exp(-d*d*1.86)
      const hover=Number(link.matches(':hover,:focus-visible')&&!state.reduced&&!holder.classList.contains('dragging'))
      const lift=uniforms.lift.value=T.MathUtils.lerp(uniforms.lift.value,hover,1-Math.exp(-dt*9))
      const pitch=(y-.5)*.177*focus+.008*Math.cos(t*.6+i)
      const angle=Math.tanh(offset)*.38+(x-.5)*.218*focus
      const roll=-.063*Math.tanh(offset)+.024*Math.sin(i*4+t*.38)+.184*(1-reveal)
      const spacing=w<h?1.042:1.168
      const side=ratio*unit*offset*(spacing+.082*d)
      const altitude=origin+unit*(.034*lift-.048*d+.014*Math.sin(i*3+t*.76))
      const z=retreat+unit*(.062*lift-.463*d)
      mesh.rotation.set(pitch,angle,roll,'YXZ')
      mesh.position.set(side,altitude,z)
      uniforms.lettering.value=T.MathUtils.smoothstep(reveal,.68,.911)
      uniforms.focus.value=focus
      uniforms.falloff.value=T.MathUtils.smoothstep(d,.9,2.4)
      uniforms.beat.value=state.levels[3]
      link.style.transform='translate(-50%,-50%) translate3d('+side+'px,'+(-altitude)+'px,'+z+'px) rotateY('+angle+'rad) rotateX('+(-pitch)+'rad) rotateZ('+(-roll)+'rad)'
      link.style.zIndex=String(20-Math.round(d*5))
    }
    const clear=renderer.autoClear
    if(reveal>.65){
      renderer.getClearColor(clearColor)
      const alpha=renderer.getClearAlpha()
      renderer.setRenderTarget(mirror)
      renderer.setClearColor(0,0)
      renderer.render(layer,lens)
      renderer.setRenderTarget(null)
      renderer.setClearColor(clearColor,alpha)
      ripples.time.value=t
      ripples.fade.value=T.MathUtils.smoothstep(reveal,.65,1)
      renderer.autoClear=false
      renderer.render(waterline,lens)
    }
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(layer,lens)
    renderer.autoClear=clear
  }
  return {ready,render}
}
