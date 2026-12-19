import * as T from './assets/three.js'

// The front is printed once. Red encodes the raised mark, green the
// lettering and blue the fine rules. All the light moves in object space.
const ratio=.71
// Anodised edges. The fourth component marks the split housing of the watch.
const finishes=[
  [.11,.72,1,0], [.76,.84,.91,0], [.15,.41,1,0], [.45,.42,1,0],
  [.99,.21,.23,0], [.05,.58,.98,0], [.76,.39,1,0], [1,.455,.14,1]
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
    ink.save()
    ink.translate(384,625)
    ink.scale(.82,1.06)
    ink.font='400 226px unbounded, sans-serif'
    ink.lineJoin='round'
    ink.lineWidth=7
    ink.strokeStyle='red'
    ink.strokeText(glyph,0,0,330)
    ink.fillText(glyph,0,0,330)
    ink.restore()
  }
  const dial=link.hasAttribute("data-dial")
  if(!dial&&identifiers[name])monogram()
  else if(!dial){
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
  function heading(value,x,y,width,sx,sy,weight){
    ink.save()
    ink.translate(x,y)
    ink.scale(sx,sy)
    ink.strokeStyle=ink.fillStyle
    ink.lineJoin='round'
    ink.lineWidth=weight
    ink.strokeText(value,0,0,width)
    ink.fillText(value,0,0,width)
    ink.restore()
  }
  ink.font='400 81px unbounded, sans-serif'
  ink.letterSpacing='3.2px'
  heading(name,54,137,575,.85,1.115,1.95)
  ink.letterSpacing='0px'
  ink.font='400 42px ibm-plex-mono, monospace'
  heading(handle,56,1001,470,.952,1.064,.95)
  ink.textAlign='right'
  ink.font='400 31px ibm-plex-mono, monospace'
  heading(String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0'),704,998,162,.95,1.065,1.1)
  ink.strokeStyle='#00ff00'
  ink.lineWidth=7
  ink.beginPath()
  if(dial){
    ink.moveTo(677,62);ink.lineTo(677,140)
    ink.moveTo(647,110);ink.lineTo(677,140);ink.lineTo(707,110)
  }else{
    ink.moveTo(648,133);ink.lineTo(707,74);ink.lineTo(707,130)
    ink.moveTo(707,74);ink.lineTo(651,74)
  }
  ink.stroke()
  ink.fillStyle='#0000ff'
  ink.fillRect(56,198,656,2)
  ink.fillRect(56,883,656,2)
  // 83 scale divisions follow the same spacing as the watch dial.
  ink.translate(384,540)
  for(let i=0;i<83;i++){
    ink.fillRect(-1.4,-303,2.8,i%5===0?21:8)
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
  uniform float focus,lift,beat,falloff,halfPlate,split;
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
    if(halfPlate!=0. && p.y*halfPlate<0.)discard;
    vec3 tint=enamel.rgb;
    float spec=pow(max(0.,1.-abs(r.x+.47*r.y+.31)),4.);
    float soft=pow(max(0.,1.-abs(r.y-.13)),4.);
    float plume=.5+.5*sin(r.x*5.2+r.y*3.+.15*sin(angle*2.));
    float polish=pow(abs(cos(angle-r.x*2.4+r.y*.7)),7.);
    float pixel=max(.00025,fwidth(d));
    float cut=cos(d*1240.)*(1.-smoothstep(.0012,.0048,pixel));
    // Graphite, a satin nickel dial and a narrow polished enamel inlay.
    vec3 white=vec3(.973,.969,.95);
    vec3 steel=vec3(.265,.276,.302)+.23*plume+.31*polish+.085*cut+.17*spec;
    float grit=grain(floor(p*1640.))-.5;
    float broad=.048*soft+.023*plume+.016*p.y;
    vec3 c=vec3(.095,.1,.113)+broad+grit*.031+spec*.043;
    float seat=1.-smoothstep(.242,.242+pixel,d);
    c=mix(c,vec3(.074,.079,.092)+.024*cut+.044*plume+.022*spec+grit*.023,seat);
    float ring=abs(d-.238);
    float edge=1.-smoothstep(.006,.006+pixel,ring);
    c=mix(c,steel*.68,edge);
    c+=tint*(.48+.38*polish+.26*beat)*exp(-abs(d-.245)*470.);
    c=mix(c,white,stamp.b*.42);
    float rim=texture2D(ink,uv+vec2(.002,.003)).r-texture2D(ink,uv-vec2(.002,.003)).r;
    float shadow=texture2D(ink,uv+vec2(-.008,.011)).r;
    vec3 foil=vec3(.699,.715,.736)+.14*plume+.18*spec+.10*polish+.045*grit;
    c*=1.-.7*shadow;
    c=mix(c,foil,stamp.r);
    c+=white*rim*.47;
    c=mix(c,white,stamp.g*(1.-smoothstep(.0,.26,split)));
    c+=spec*white*(.025+lift*.068);
    vec2 corner=abs(p)-vec2(.323,.468);
    float inset=.032-length(max(corner,vec2(0.)))-min(0.,max(corner.x,corner.y));
    float aa=max(fwidth(inset),.0004);
    float trace=1.-smoothstep(.0018,.0018+aa,abs(inset-.009));
    float ribbon=pow(.5+.5*cos(angle*2.-r.x*4.+.55),6.);
    vec3 edgeColour=tint*(.79+.16*focus+.16*beat+.25*lift)+(.26+.19*lift)*ribbon;
    c+=tint*(.034+.033*lift)*exp(-abs(inset-.01)*56.);
    c=mix(c,edgeColour,trace);
    c+=.11*white*exp(-abs(inset-.017)*580.);
    if(enamel.a>.5){
      float latch=(1.-smoothstep(.001,.001+pixel,abs(p.y)))*step(.244,d);
      c=mix(c,vec3(.035)+.32*tint*split,latch);
      // A recessed, machined lip runs along both edges of the cut.
      float seam=abs(p.y);
      if(seam<.012&&d>.232){
        float rail=exp(-abs(seam-.005)*390.);
        c+=rail*steel*(.32+.54*split);
        c+=tint*split*exp(-abs(seam-.002)*900.);
      }
      if(d<.229){
        if(d<.219)discard;
        c=vec3(.038,.039,.045)+steel*.48*exp(-abs(d-.222)*510.);
      }
    }
    if(vLocal.z<.0168)c=(tint*.77+steel*.16)*(.54+.28*abs(n.y)+.27*spec);
    c*=.81+.19*focus;
    gl_FragColor=vec4(c*(1.-falloff*.4),1.);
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
  const mount=new T.Object3D()
  const objects=links.map((link,i)=>{
    const uniforms={
      enamel:{value:new T.Vector4(...finishes[i])},ink:{value:null},
      focus:{value:0},falloff:{value:0},halfPlate:{value:0},split:{value:0},lift:{value:0},beat:{value:0}
    }
    const mesh=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms}))
    layer.add(mesh)
    let lower
    if(link.hasAttribute('data-dial')){
      uniforms.halfPlate.value=1
      const base={...uniforms,halfPlate:{value:-1}}
      lower=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:base}))
      layer.add(lower)
    }
    return {link,mesh,uniforms,lower}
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
    for(const {mesh,lower} of objects){mesh.scale.setScalar(unit);if(lower)lower.scale.setScalar(unit)}
  }
  const smooth=T.MathUtils.smoothstep
  function layout(w,h,state,x,y,t,dt){
    if(w!==width||h!==height)resize(w,h)
    const last=objects.length-1
    const drift=state.reduced?0:t
    const origin=h*.042,open=state.unseal
    const split=smooth(open,.047,.55)
    const align=smooth(open,0,.4)
    const slide=state.slide
    const reveal=smooth(slide,-1.12,-.02)
    // A finite strip curves away from the lens. End margins bring the
    // first and final faces inwards on wide screens without looping.
    const inset=Math.max(0,(w-unit*.92)*.26)
    const margin=inset*(smooth(slide,last-1.6,last)-1+smooth(slide,0,1.6))
    const entry=(1-reveal)*(w*.63+unit*.68)
    let watchVisible=false
    for(const [i,{mesh,link,uniforms,lower}] of objects.entries()){
      const offset=i-slide
      const d=Math.abs(offset)
      const focus=Math.exp(-d*d*1.47)
      const retreat=1-focus
      const hover=Number(link.matches(':hover,:focus-visible')&&!state.reduced&&!holder.classList.contains('dragging'))
      const lift=uniforms.lift.value=T.MathUtils.lerp(uniforms.lift.value,hover,1-Math.exp(-dt*9))
      const beat=state.reduced?0:state.levels[3]
      const arc=Math.tanh(offset*1.16)
      const pitch=((y-.5)*.167*focus+.013*Math.cos(drift*.6+i)-.059*retreat)*(1-align)
      const angle=(-arc*.51+(x-.5)*.21*focus-.049*Math.cos(drift*.48+i))*(1-align)
      const roll=(.048*arc+.016*Math.sin(i*4+drift*.38)+.088*(1-reveal))*(1-align)
      const altitude=origin+unit*(.024*lift+.011*Math.sin(i*3+drift*.76)-.086*retreat-.039*arc)*(1-align)
      const z=unit*(.075*lift+.009*beat)-depth*(.24*retreat+.074*d+.35*(1-reveal))
      const gap=unit*(.658+.158/(1+.3*d)-.046*(1-smooth(w/h,.65,1.05)))
      const lane=offset*gap+entry+margin*(1-align)-(lower?0:align*w*.72)
      const side=lane*(1-z/depth)
      const visible=Math.abs(lane)<w*.5+unit*.54
      link.hidden=!visible
      mesh.visible=visible
      if(lower)lower.visible=visible
      if(!visible){uniforms.lift.value=0;continue}
      mesh.rotation.set(pitch,angle,roll,'YXZ')
      mesh.position.set(side,altitude,z)
      if(lower){
        watchVisible=true
        mount.position.copy(mesh.position)
        mount.quaternion.copy(mesh.quaternion)
        // The two halves leave the dial on its own spindle.
        lower.position.copy(mesh.position)
        lower.quaternion.copy(mesh.quaternion)
        mesh.position.y+=split*h*.72
        lower.position.y-=split*h*.72
        mesh.rotation.z+=.105*split
        lower.rotation.z-=.105*split
      }
      uniforms.focus.value=focus
      uniforms.falloff.value=smooth(d,1.3,3.8)
      uniforms.beat.value=beat
      uniforms.split.value=split
      link.style.transform='translate(-50%,-50%) translate3d('+side+'px,'+(-altitude)+'px,'+z+'px) rotateY('+angle+'rad) rotateX('+(-pitch)+'rad) rotateZ('+(-roll)+'rad)'
      link.style.zIndex=String(100-Math.round(d*10))
    }
    return watchVisible
  }

  function render(state,t){
    const reveal=smooth(state.slide,-1.12,-.02)
    const open=state.unseal
    const clear=renderer.autoClear
    if(reveal>.2&&open<.28){
      renderer.getClearColor(clearColor)
      const alpha=renderer.getClearAlpha()
      renderer.setRenderTarget(mirror)
      renderer.setClearColor(0,0)
      renderer.render(layer,lens)
      renderer.setRenderTarget(null)
      renderer.setClearColor(clearColor,alpha)
      ripples.time.value=t
      ripples.fade.value=smooth(reveal,.2,1)*(1-smooth(open,0,.28))
      renderer.autoClear=false
      renderer.render(waterline,lens)
    }
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(layer,lens)
    renderer.autoClear=clear
  }

  // Put the observer in the dial's coordinate system, preserving the
  // perspective of the plate. The last part of the move joins the lake camera.
  const observer=new T.PerspectiveCamera()
  const turn=new T.Quaternion(),north=new T.Vector3(0,1,0)
  function dialView(camera,center,due,open){
    const blend=smooth(open,.07,.87)
    observer.copy(lens)
    turn.copy(mount.quaternion).invert()
    observer.quaternion.setFromAxisAngle(north,due).multiply(turn)
    observer.position.subVectors(lens.position,mount.position).applyQuaternion(observer.quaternion)
    observer.position.multiplyScalar(15.1/unit*(1-.14*smooth(open,0,.54))).add(center)
    observer.position.lerp(camera.position,blend)
    observer.quaternion.slerp(camera.quaternion,blend)
    // Interpolate focal length, not field angle, through the change of lenses.
    const a=observer.projectionMatrix.elements,b=camera.projectionMatrix.elements
    for(const i of [0,5,8,9,10,14])a[i]+=blend*(b[i]-a[i])
    observer.projectionMatrixInverse.copy(observer.projectionMatrix).invert()
    observer.updateMatrixWorld()
    return observer
  }
  return {ready,layout,render,dialView}
}
