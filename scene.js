import * as T from './assets/three.js'
import {createMaterials} from './materials.js?v=20'
import {clockTitle} from './digits.js?v=20'
import {macroLens} from './lens.js?v=20'
import {createWatch} from './watch.js?v=20'
import {stationModel,landscape,cassetteDeck,harborSign,ridges} from './models.js?v=20'

export function createScene(state){
  const canvas=document.querySelector('#ocean'),weather=document.querySelector('#weather')
  const target=document.querySelector('#tune'),body=document.body
  const ctx=weather.getContext('2d')
  let renderer
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  }catch{
    body.classList.add('no-gl')
    return ()=>{}
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,420)
  const shoot=macroLens(renderer,camera)
  const reflection=new T.PerspectiveCamera(),rt=new T.WebGLRenderTarget(640,360)
  const {sky,solid,water,mist,u}=createMaterials()
  const air=new T.Mesh(new T.PlaneGeometry(2,2),sky)
  air.frustumCulled=false;air.renderOrder=-10;scene.add(air)
  const fog=new T.Mesh(air.geometry,mist)
  fog.frustumCulled=false;fog.renderOrder=10;scene.add(fog)
  const sea=new T.Mesh(new T.PlaneGeometry(190,166,200,248),water)
  // Stretch the outer rings of vertices far past the optical horizon.
  const oceanGrid=sea.geometry.attributes.position
  for(let n=0;n<oceanGrid.count;n++){
    const a=oceanGrid.getX(n),b=oceanGrid.getY(n)
    oceanGrid.setXY(n,a+155*(a/95)**5,b+155*(b/83)**5)
  }
  sea.rotation.x=-Math.PI*.5;sea.position.z=-17;sea.renderOrder=-2
  scene.add(sea)
  u.mirror.value=rt.texture
  const playerMat=new T.ShaderMaterial({
    vertexShader:solid.vertexShader,fragmentShader:solid.fragmentShader,
    uniforms:u,defines:{PLAYER:1},side:T.DoubleSide
  })
  const station=stationModel(solid),clock=createWatch(u)
  const sign=harborSign(solid),skyline=ridges(solid)
  const drawDigits=clockTitle(document.querySelector('#project'),state)
  const island=station.group,snowfield=landscape(solid)
  const mountain=new T.Group()
  mountain.position.set(-30.75,7.4,-48.9)
  mountain.rotation.y=.88
  mountain.add(clock.group,snowfield)
  u.pass.value.copy(mountain.position)
  const instrument=cassetteDeck(playerMat,snowfield.userData.surface)
  mountain.add(instrument.group)
  scene.add(island,mountain,skyline,sign)
  instrument.group.getWorldPosition(u.machine.value)
  const finish=u.machine.value,macroPos=new T.Vector3(),macroAim=new T.Vector3()
  const clockCenter=mountain.position.clone().add(clock.group.position)

  const side=Math.min(2048,renderer.capabilities.maxTextureSize,innerWidth<600?1024:2048)
  const depth=new T.WebGLRenderTarget(side,side,{depthTexture:new T.DepthTexture(side,side,T.UnsignedIntType)})
  const sun=new T.OrthographicCamera(-9.1,9.1,9.1,-9.1,.5,46)
  sun.position.set(-9,18.72,8)
  sun.lookAt(0,5.72,0)
  sun.updateMatrixWorld()
  u.lightSpace.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
  u.occlusion.value=depth.depthTexture;u.texel.value=1/side
  const caster=new T.MeshDepthMaterial({side:T.DoubleSide})
  let lastShadow=-1,lastShadowTime=-1
  function shadows(i,t){
    if(lastShadow===i&&(i===0||t-lastShadowTime<1/32))return
    if(i!==lastShadow){
      sun.position.set(-9,18.72,8)
      const center=new T.Vector3(0,5.72,0)
      if(i>=1){
        center.add(mountain.position)
        sun.position.applyAxisAngle(new T.Vector3(0,1,0),mountain.rotation.y).add(mountain.position)
      }
      if(i===2){
        sun.position.sub(center).add(finish);center.copy(finish)
      }
      sun.zoom=i===2?18:1
      // The macro shot needs sub-millimetre shadow bias for the jack and lead.
      const lightDistance=sun.position.distanceTo(center)
      sun.near=i===2?lightDistance-1:.5
      sun.far=i===2?lightDistance+1:46
      sun.updateProjectionMatrix()
      sun.lookAt(center);sun.updateMatrixWorld()
      u.lightSpace.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
    }
    lastShadow=i;lastShadowTime=t
    air.visible=sea.visible=station.halo.visible=false
    const watchVisible=clock.group.visible
    clock.lens.forEach(m=>m.visible=false)
    clock.group.visible=i===1
    scene.overrideMaterial=caster
    renderer.setRenderTarget(depth)
    renderer.render(scene,sun)
    renderer.setRenderTarget(null)
    scene.overrideMaterial=null
    clock.group.visible=watchVisible
    clock.lens.forEach(m=>m.visible=true)
    air.visible=true;station.halo.visible=i===0
  }
  const origin=new T.Vector3(0,5.72,0),point=new T.Vector3(),aim=origin.clone()
  const startPos=new T.Vector3(),endPos=new T.Vector3(),gate=new T.Vector3(-1.11,5.88,0)
  const tangent=new T.Vector3(-.571,.167,-.807)
  const mix=T.MathUtils.lerp,step=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
  let clockSpeed=0,opening=0,freeze=0,sector=0
  let clockTime=0,elapsedWeather=0
  const screenPoint=new T.Vector3(),edge=new T.Vector3()
  function placeSign(){
    const aspect=w/h,scale=portrait?Math.max(1.95,1.02/aspect):Math.max(1,1.41/aspect)
    const pitch=Math.atan2(3.72,21.45),angle=.48,span=.68865*scale
    const ratio=portrait?Math.min(.748,.57/aspect):Math.min(.393,.985/aspect)
    const yOffset=portrait?.334:.047
    const depth=portrait?1.94/(span*(yOffset*Math.cos(pitch)+.278*aspect*ratio)-Math.sin(pitch)):17.3
    const width=span*depth*aspect*ratio
    const yShift=yOffset*span*depth
    const side=portrait?0:span*depth*aspect*(-.427)
    const forward=21.45-depth*Math.cos(pitch)-yShift*Math.sin(pitch)
    sign.position.set(Math.sin(angle)*forward+Math.cos(angle)*side,
      2+Math.sin(pitch)*depth-yShift*Math.cos(pitch),
      Math.cos(angle)*forward-Math.sin(angle)*side)
    sign.userData.level=sign.position.y
    sign.rotation.y=angle
    sign.scale.setScalar(width/sign.userData.width)
  }
  const pads=[...document.querySelectorAll('.shortcuts a,.shortcuts button')]
  const profile=document.querySelector('.profile')
  const padPoint=new T.Vector3(),hover=new Float32Array(pads.length)
  function moveDock(dt,p,reduce){
    if(!sign.visible)return
    sign.position.y=sign.userData.level+(reduce?0:.026*Math.sin(time*1.14))
    sign.rotation.z=reduce?0:.005*Math.sin(time*.82)
    sign.updateMatrixWorld()
    const keys=sign.userData.keys
    for(let i=0;i<keys.length;i++){
      const cap=keys[i]
      const over=state.selector===i||state.channel===i
      hover[i]=mix(hover[i],over?1:0,reduce?1:1-Math.exp(-dt*12))
      cap.position.z=5+11*hover[i]-(state.pushed===i?15:0)
      cap.scale.setScalar(1+hover[i]*.102)
      cap.children[0].visible=hover[i]>.14
      if(p>.135)continue
      padPoint.set(0,0,15);cap.localToWorld(padPoint).project(camera)
      const px=(padPoint.x+1)*w*.5,py=(1-padPoint.y)*h*.5
      const pad=pads[i]
      pad.style.transform='translate3d('+px.toFixed(2)+'px,'+py.toFixed(2)+'px,0) translate(-50%,-50%)'
      padPoint.set(52,0,15);cap.localToWorld(padPoint).project(camera)
      const diameter=Math.max(42,Math.abs((padPoint.x+1)*w-2*px)/(1+hover[i]*.102))
      pad.style.width=pad.style.height=diameter.toFixed(1)+'px'
      if(state.channel===i){
        padPoint.set(0,sign.userData.height,0)
        sign.localToWorld(padPoint).project(camera)
        state.placeContact(px,py,diameter*.5,(1-padPoint.y)*h*.5)
      }
    }
    if(p<.135){
      padPoint.set(-sign.userData.width*.5,sign.userData.height,0)
      sign.localToWorld(padPoint).project(camera)
      const sx=(1+padPoint.x)*w*.5,sy=(1-padPoint.y)*h*.5
      profile.style.setProperty('--sx',Math.max(14,sx).toFixed(2)+'px')
      profile.style.setProperty('--sy',(sy-Math.min(h*.027,26)).toFixed(2)+'px')
    }
  }
  // Project the actual transport keys. Hit regions keep following the moving case.
  const keyPositions=instrument.keys.map(()=>new T.Vector3())
  state.pickKey=(px,py)=>{
    const span=keyPositions[0].distanceTo(keyPositions[1])
    let nearest=-1,limit=Math.max(span*.59,14)
    keyPositions.forEach((pos,i)=>{
      const d=Math.hypot(pos.x-px,pos.y-py)
      if(d<limit){nearest=i;limit=d}
    })
    return nearest
  }
  function projectControls(){
    instrument.keys.forEach((key,i)=>{
      const pos=keyPositions[i].set(0,0,.115)
      key.localToWorld(pos).project(camera)
      pos.set((pos.x+1)*w*.5,(1-pos.y)*h*.5,0)
    })
  }
  let w,h,portrait,density=1,raf=0,frames=0,total=0,lastMirror=-1
  let x=.5,y=.5,mx=.5,my=.5,active=false,time=0,last=0,wind=0
  const drops=Array.from({length:760},()=>({
    x:Math.random()*1.25-.125,y:Math.random()*1.12-.06,z:.55+Math.random()*2.9,
    speed:.75+.5*Math.random(),seed:Math.random()*6.28
  }))
  const clamp=T.MathUtils.clamp
  function resize(){
    w=body.clientWidth;h=body.clientHeight;portrait=w<=h
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.24),2,Math.sqrt(2950000/(w*h)))*density)
    renderer.setSize(w,h,false)
    const fx=Math.min(devicePixelRatio,1.5)
    weather.width=Math.round(w*fx);weather.height=Math.round(h*fx)
    ctx.setTransform(fx,0,0,fx,0,0)
    rt.setSize(Math.min(w,790),Math.min(h,480))
    lastMirror=-1
    placeSign()
    u.screen.value.set(w,h)
    request()
  }
  addEventListener('resize',resize)
  canvas.addEventListener('webglcontextrestored',()=>{lastMirror=lastShadow=-1;request()})
  addEventListener('pointermove',e=>{mx=e.clientX/w;my=e.clientY/h;active=true},{passive:true})
  function reset(){active=false;mx=my=.5}
  document.addEventListener('pointerleave',reset)
  addEventListener('pointerup',e=>{if(e.pointerType==='touch')reset()})
  function precipitation(dt,i,opacity){
    ctx.clearRect(0,0,w,h)
    if(state.reduced||opacity<.05)return
    const snow=i!==0
    const n=Math.min(drops.length,Math.floor(w*h/(snow?1900:1300))+90)
    const flight=Math.sin(state.travel*Math.PI)
    const speed=Math.min(h,950)*(snow?.084:1.04)*(1-.83*state.hold)
    const air=wind*.14+(snow?-.52:-.24)
    ctx.strokeStyle='#c1e0f2';ctx.fillStyle='#e2f1ff'
    ctx.lineCap='round'
    for(let j=0;j<n;j++){
      const d=drops[j],v=speed*d.speed/d.z
      const breeze=snow?Math.cos(time+d.seed)*.65:Math.sin(time*.6+d.seed)*.027
      const dx=(d.x-x)*w,dy=(d.y-y)*h
      const force=active?Math.max(0,1-(dx*dx+dy*dy)/32000):0
      d.x+=(v*(air+breeze)+dx*force*2+(d.x-.5)*w*flight*1.8)*dt/w
      d.y+=(v+dy*force*.65+(d.y-.47)*h*flight*1.16)*dt/h
      if(d.y<-.06)d.y=1.05
      if(d.y>1.06){d.y=-.06;d.x=Math.random()*1.22-.08}
      if(d.x<-.09)d.x+=1.19
      if(d.x>1.11)d.x-=1.19
      const px=d.x*w,py=d.y*h
      const alpha=opacity*(snow?.52:.22)*Math.min(1,1/d.z)*(portrait?clamp((.69-d.y)*6,0,1):1)
      if(alpha<.01)continue
      ctx.globalAlpha=alpha
      ctx.beginPath()
      if(snow){
        const radius=(i===2?1.55:1.28)/d.z
        if(j%7===0){
          const gust=1.6+Math.sin(d.seed+time*1.1)
          ctx.lineWidth=radius*.86
          ctx.moveTo(px,py);ctx.lineTo(px+gust*3*radius,py-radius*2)
          ctx.stroke()
        }else{ctx.arc(px,py,radius,0,Math.PI*2);ctx.fill()}
        if(d.z<.81){ctx.globalAlpha=alpha*.23;ctx.beginPath();ctx.arc(px,py,radius*2.15,0,Math.PI*2);ctx.fill()}
      }else{
        const len=v*.018*(1+flight*.85)
        ctx.lineWidth=Math.min(1.15,1.15/d.z)
        ctx.moveTo(px,py);ctx.lineTo(px+len*(air+breeze),py+len);ctx.stroke()
      }
    }
    ctx.globalAlpha=1
  }

  const pins=clock.anchors.map(()=>new T.Vector3())
  function readouts(alpha,inspection){
    const sec=(clockTime+12)%83
    ctx.save()
    ctx.strokeStyle='#e2f5ff';ctx.fillStyle='white'
    ctx.lineWidth=.85;ctx.font='11px ibm-plex-mono,monospace'
    ctx.shadowColor='#172e42';ctx.shadowBlur=3
    for(let i=0;i<pins.length;i++){
      const a=pins[i].setFromMatrixPosition(clock.anchors[i].matrixWorld).project(camera)
      a.set((a.x+1)*w*.5,(1-a.y)*h*.5,0)
    }
    function tag({x,y},offset,dy,label,a){
      if(a<.01||x<6||x>w-6||y<8||y>h*.88)return
      const dir=x>w-68?-1:x<63?1:Math.sign(offset)
      const tx=x+dir*Math.abs(offset)*(portrait?.49:1)*a
      const topLimit=Math.min(100,h*.145)
      const ty=Math.max(topLimit,y+dy*a)
      ctx.globalAlpha=alpha*a
      ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3)
      ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.lineTo(tx+dir*11,ty);ctx.stroke()
      ctx.textAlign=dir>0?'left':'right';ctx.fillText(label.slice(0,Math.ceil(a*label.length)),tx+dir*15,ty+3)
    }
    const fade=1-step(inspection,.08,.42),end=step(inspection,.72,.99)
    const focus=Math.max(opening,freeze)
    tag(pins[6],52,-32,'+'+sec.toFixed(1),fade)
    tag(pins[7],-32,-32,'17',fade*focus)
    tag(pins[9],27,-27,'83',fade*focus)
    tag(pins[3],32,-28,'+'+Math.floor(sec),end)
    if(!portrait&&w/h<2.34){
      edge.set(-4.9,snowfield.userData.height(-4.9,3.8)+1.14,3.8).applyMatrix4(mountain.matrixWorld).project(camera)
      const px=(1+edge.x)*w*.5,py=(1-edge.y)*h*.5
      const gust=active&&Math.hypot(x*w-px,y*h-py)<69
      tag({x:px,y:py},-41,37, gust?((5.4+1.5*Math.sin(clockTime*.61)+8.6)*(1-freeze)).toFixed(1)+' m/s':'−17.8°',fade)
    }
    if(freeze>.04){
      const {x,y}=pins[2],r=(.042+.086*freeze)*Math.min(w,h)
      ctx.globalAlpha=freeze*alpha*(fade+end)*.9
      ctx.beginPath()
      for(let j=0;j<83;j++){
        const a=j*2*Math.PI/83,dx=Math.cos(a),dy=Math.sin(a),l=j%5?2.5:6
        ctx.moveTo(x+r*dx,y+r*dy);ctx.lineTo(x+(r+l)*dx,y+(r+l)*dy)
      }
      ctx.stroke();ctx.beginPath();ctx.arc(x,y,r-4,-Math.PI/2,freeze*2*Math.PI-Math.PI/2);ctx.stroke()
    }
    if(focus>.04){
      ctx.globalAlpha=alpha*focus*(fade+end)*.73
      ctx.beginPath()
      for(const i of inspection>.52?[4,2,3]:[7,0,2,6,9])ctx.lineTo(pins[i].x,pins[i].y)
      ctx.stroke()
    }
    ctx.restore()
  }

  const glint=new T.Vector3(),spring=new T.Vector3(),peek=new T.Vector3()
  let inspection=0
  function render(now){
    raf=0
    if(document.hidden)return
    const elapsed=last?now-last:16,dt=Math.min(.07,elapsed/1000)
    // Skip surplus frames on very high refresh displays while the camera is idle.
    if(elapsed<11.0&&!state.reduced&&!state.paused&&!state.hold){request();return}
    last=now
    const i=state.scene,reduce=state.reduced,cut=reduce?0:Math.exp(-((state.travel-.41)**2)/.022)
    if(!reduce){
      time+=dt
      const ease=1-Math.exp(-dt*5.2)
      x+=(mx-x)*ease;y+=(my-y)*ease
      wind+=((mx-x)*3.2-wind)*ease

    }else{x=y=.5}
    const hold=reduce?0:state.hold
    const q=state.closeup
    const inspectTarget=state.inspect&&i===1?1:0
    inspection=reduce?inspectTarget:mix(inspection,inspectTarget,1-Math.exp(-dt*3.4))
    const phase=step(inspection,0,1)*step(state.travel,.6,1)*(1-step(q,0,.24))
    freeze=reduce?0:mix(freeze,Number(state.freeze&&i===1),1-Math.exp(-dt*5.2))
    if(freeze<.001)freeze=0
    clockSpeed=1-step(freeze,0,.91)
    if(!reduce){clockTime+=dt*clockSpeed;elapsedWeather+=dt*clockSpeed}
    u.freeze.value=freeze
    u.t.value=elapsedWeather;u.energy.value=hold;u.sound.value=state.sample?.()||0
    u.mouse.value.set(x,y);u.station.value=i
    u.storm.value=reduce?0:Math.pow(Math.max(0,Math.sin(time*.49-1.6)),122)*(.33+.06*Math.sin(time*16))
    // The station and the mountain share a world. Both remain in view as
    // the camera crosses the opening just to the left of the signal beam.
    const p=state.travel
    const through=Math.sin(Math.PI*p)
    u.travel.value=p
    const cx=portrait?.5:.73+.01*p-.212*through**2-.09*Math.sin(Math.PI*q)-.03*q
    const spread=freeze*(1-phase)
    const cy=(portrait?.30+.17*through:.451+.039*p)+.018*spread
    const scale=portrait?Math.max(1.95,1.02*h/w):Math.max(1,(1.41+.22*q)*h/w)
    camera.fov=360/Math.PI*Math.atan(Math.tan(Math.PI*19/180)*scale*(1+.11*through+.095*spread))
    camera.setViewOffset(w,h,(.5-cx)*w,(.5-cy)*h,w,h)
    u.focus.value.set(cx,1-cy)
    const nearPhone=portrait?1-step(p,0,.4):0
    const orbit=(x-.5)*(.029+.138*p-.014*nearPhone)+Math.sin(elapsedWeather*.19)*(.003+.006*p)
    const zoom=1-hold*(.109-.099*nearPhone)
    const lift=(y-.5)*(.53+.56*p-.47*nearPhone)+Math.sin(elapsedWeather*.45)*(.038-.029*nearPhone)
    const departure=.48+orbit-hold*(.185-.179*nearPhone),arrival=.42+orbit
    startPos.set(Math.sin(departure)*21.45*zoom,2+lift,Math.cos(departure)*21.45*zoom)
    endPos.set(Math.sin(arrival)*17.1*zoom,7.28+lift,Math.cos(arrival)*17.1*zoom).add(mountain.position)
    {
      const first=p<.286
      const k=first?p/.286:(p-.286)/.714
      const a=first?startPos:gate,b=first?gate:endPos
      camera.position.lerpVectors(a,b,k)
      const bend=first?-k*k*(1-k):k*(1-k)*(1-k)
      camera.position.addScaledVector(tangent,bend*(first?22:55))
      camera.position.addScaledVector(b,-bend).addScaledVector(a,bend)
      camera.position.y+=1.38*Math.sin(Math.PI*step(p,.286,1))
      const yaw=mix(departure,arrival,p)+.197*through
      const pitch=mix(Math.atan2(3.72-lift,21.45*zoom),Math.atan2(-1.56-lift,17.1*zoom),step(p,.36,.95))
      aim.set(-Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw)).multiplyScalar(mix(21.45,17.1,p)*zoom).add(camera.position)
      u.drift.value.set((.48-yaw)*.62,(pitch-.17)*.44)
    }
    if(q>0){
      const theta=.64+orbit
      macroPos.set(Math.sin(theta)*.381,.454+lift*.054,Math.cos(theta)*.381).add(finish)
      macroAim.copy(finish)
      const dolly=1-(Math.pow(23,1-q)-1)/22
      camera.position.lerp(macroPos,dolly);aim.lerp(macroAim,dolly)
      camera.position.y+=Math.sin(Math.PI*q)*.35*(1-q)
      u.drift.value.x-=q*.16
      u.drift.value.y-=q*.12
    }
    if(phase>0){
      spring.set(-.76,-.73,.43).multiplyScalar(1.18).applyQuaternion(clock.group.quaternion)
      spring.applyQuaternion(mountain.quaternion).add(clockCenter)
      peek.set(Math.sin(arrival)*5.65,1.21,Math.cos(arrival)*5.65).add(spring)
      aim.lerp(spring,phase);camera.position.lerp(peek,phase)
    }
    aim.x+=(x-.5)*(.23-.225*q-.18*nearPhone);aim.y-=(y-.5)*(.17-.165*q-.13*nearPhone)
    camera.lookAt(aim)
    camera.rotateZ(-.038*through*Math.sin(p*Math.PI*2))
    camera.updateMatrixWorld()
    sign.visible=p<.28
    moveDock(dt,p,reduce)
    island.visible=p<.65
    station.halo.material.uniforms.power.value=hold*2.7
    screenPoint.copy(clockCenter).project(camera)
    const dx=x*w-(screenPoint.x+1)*w*.5,dy=(1-screenPoint.y)*h*.5-y*h
    const radius=4*h/(.68865*scale*17.1)
    const distance=Math.hypot(dx,dy)/radius
    const focus=(active?(1-step(distance,.56,1.38)):0)
    const openTarget=i===1&&!reduce?(Math.max(focus,freeze))*step(p,.75,1)*(1-step(q,0,.32)):0
    opening=reduce?0:mix(opening,openTarget,1-Math.exp(-dt*5.2))
    const targetAngle=distance<.28||freeze>.03?Math.PI*.56:Math.atan2(dy,dx)
    sector+=Math.atan2(Math.sin(targetAngle-sector),Math.cos(targetAngle-sector))*(1-Math.exp(-dt*8))
    u.opening.value=opening
    glint.set(x*2-1,1-y*2,.5).unproject(camera).sub(camera.position).normalize()
    glint.multiplyScalar(camera.position.distanceTo(clockCenter)-1.12).add(camera.position)
    // The escapement remains in motion all the way through the gateway.
    instrument.group.visible=p>.52
    clock.animate(clockTime,phase,opening,sector,freeze,glint,portrait)
    if(i===1)state.progress?.(phase,(clockTime+12)%83,freeze)
    if(p>.25)snowfield.userData.animate(elapsedWeather)
    if(p>.35)instrument.animate(elapsedWeather,dt,state)
    if(q>0)projectControls()
    fog.visible=false
    shadows(q>.76?2:p>.32?1:0,time)
    if(i===0&&p<.275){
      point.set(0,3.98,0).project(camera)
      target.style.transform='translate3d('+((point.x+1)*w*.5).toFixed(2)+'px,'+((1-point.y)*h*.5).toFixed(2)+'px,0) translate(-50%,-22px)'
    }
    // Render a reflected view of the island, then project it onto the displaced water mesh.
    const inMotion=through>.001||hold>0
    if((p<.88)&&(inMotion||reduce||time-lastMirror>1/40)){
      lastMirror=time
      reflection.copy(camera)
      reflection.position.y=-camera.position.y
      reflection.lookAt(aim.x,-aim.y,aim.z)
      reflection.updateMatrixWorld()
      u.mirrorMatrix.value.multiplyMatrices(reflection.projectionMatrix,reflection.matrixWorldInverse)
      sea.visible=false
      renderer.setRenderTarget(rt)
      // The snow shelf occludes the watch from the mirrored sea-level camera.
      clock.group.visible=false
      renderer.render(scene,reflection)
      clock.group.visible=true
      renderer.setRenderTarget(null)
    }
    sea.visible=p<.88
    fog.visible=cut>.01
    u.cut.value=cut
    shoot(scene,q,phase)
    if(!body.classList.contains('ready'))body.classList.add('ready')
    precipitation(dt*clockSpeed,i,(1-.24*cut)*(1-.99*through**16))
    if(i===1){
      drawDigits(now,time,freeze)
      const fade=step(p,.85,1)*(1-step(q,0,.21))
      if(fade>.01&&!reduce)readouts(fade,phase)
    }
    if(!reduce&&!state.paused&&elapsed<300&&time>2){
      frames++;total+=elapsed
      if(frames===120){
        if(location.search.includes('stats')) console.info('station-frame',i,Math.round(frames*10000/total)/10,renderer.domElement.width)
        if(total/frames>29&&density>.76){density*=.88;resize()}
        total=frames=0
      }
    }
    if(state.entered&&!reduce&&!state.paused)request()
  }
  // Draw each lighting setup and both post-processing variants behind the entry
  // screen. This uploads geometry, textures and framebuffer attachments up front.
  request.warm=async ()=>{
    cancelAnimationFrame(raf)
    raf=0
    try{
      for(const [sceneIndex,travel,closeup,inspect] of [[0,0,0,false],[1,1,0,false],[1,1,0,true],[2,1,1,false]]){
        await new Promise(resolve=>requestAnimationFrame(resolve))
        Object.assign(state,{scene:sceneIndex,travel,closeup,inspect})
        inspection=Number(inspect)
        last=0
        render(performance.now())
      }
    }finally{
      Object.assign(state,{scene:0,travel:0,closeup:0,inspect:false})
      inspection=0
      last=0
      lastMirror=lastShadow=-1
      render(performance.now())
    }
  }
  function request(){if(!raf)raf=requestAnimationFrame(render)}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=0;request()}})
  resize()
  return request
}
