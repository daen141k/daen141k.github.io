import {makeWordmark} from './type.js?v=32'
import * as T from './assets/three.js'
import {createMaterials} from './materials.js?v=32'
import {createField} from './field.js?v=32'
import {stationModel,ridges} from './models.js?v=32'

import {makePasses} from './passes.js?v=32'

export function createScene(state,links){
  const canvas=document.querySelector('#ocean'),weather=document.querySelector('#weather')
  const body=document.body
  const ctx=weather.getContext('2d')
  let renderer
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  }catch{
    body.classList.add('no-gl')
    return ()=>{}
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,420)
  const field=createField(renderer)
  const reflection=new T.PerspectiveCamera(),rt=new T.WebGLRenderTarget(640,360)
  const {sky,solid,water,mist,u}=createMaterials()
  const letters=makeWordmark(scene,u)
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
  const passes=makePasses(renderer,links)
  const station=stationModel(solid)
  const skyline=ridges(solid)
  const island=station.group
  scene.add(island,skyline)
  // Survey the sun from the opening view. A single world-space point
  // drives the sun, the reflected highlight and the axis of the movement.
  const due=.634
  const east=new T.Vector3(Math.cos(due),0,-Math.sin(due))
  const forward=new T.Vector3(-Math.sin(due),0,-Math.cos(due))
  const quay=new T.Vector3(Math.sin(.48)*21.45,2,Math.cos(.48)*21.45)
  const sunCenter=u.heliostat.value.copy(quay).addScaledVector(forward,83)
  sunCenter.y+=83*.155
  const path=new T.CatmullRomCurve3([
    [0,0,2],[9,-.69,1.31],[22,-2.65,1.04],[36,-2.97,3.8],
    [50,-1.8,8.35],[60,-.16,10.48],[66.1,1.46,11.86]
  ].map(([d,offset,height])=>quay.clone().addScaledVector(forward,d).addScaledVector(east,offset).setY(height)))
  const bearing=new T.Vector3(),track=new T.Vector3(),base=new T.Vector3()

  const side=Math.min(2048,renderer.capabilities.maxTextureSize,innerWidth<600?1024:2048)
  const depth=new T.WebGLRenderTarget(side,side,{depthTexture:new T.DepthTexture(side,side,T.UnsignedIntType)})
  const sun=new T.OrthographicCamera(-9.1,9.1,9.1,-9.1,.5,46)
  sun.position.set(-9,18.72,8)
  sun.lookAt(0,5.72,0)
  sun.updateMatrixWorld()
  u.lightSpace.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
  u.occlusion.value=depth.depthTexture;u.texel.value=1/side
  const caster=new T.MeshDepthMaterial({side:T.DoubleSide})
  let lastShadow=-1
  function shadows(){
    if(lastShadow===0)return
    lastShadow=0
    air.visible=sea.visible=station.halo.visible=false
    scene.overrideMaterial=caster
    renderer.setRenderTarget(depth)
    renderer.render(scene,sun)
    renderer.setRenderTarget(null)
    scene.overrideMaterial=null
    air.visible=station.halo.visible=true
  }
  const aim=new T.Vector3()
  const mix=T.MathUtils.lerp,step=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
  let elapsedWeather=0
  let w,h,portrait,density=1,raf=0,frames=0,total=0,lastMirror=-1
  let x=.5,y=.5,mx=.5,my=.5,active=false,time=0,last=0,wind=0
  const drops=Array.from({length:760},()=>({
    x:Math.random()*1.25-.125,y:Math.random()*1.12-.06,z:.55+Math.random()*2.9,
    speed:.75+.5*Math.random(),seed:Math.random()*6.28
  }))
  const clamp=T.MathUtils.clamp
  function resize(){
    w=body.clientWidth;h=body.clientHeight;portrait=w<=h
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.36),2,Math.sqrt(3100000/(w*h)))*density)
    renderer.setSize(w,h,false)
    const fx=Math.min(devicePixelRatio,1.5)
    weather.width=Math.round(w*fx);weather.height=Math.round(h*fx)
    ctx.setTransform(fx,0,0,fx,0,0)
    rt.setSize(Math.min(w,1024),Math.min(h,640))
    lastMirror=-1
    u.screen.value.set(w,h)
    letters.place()
    request()
  }
  addEventListener('resize',resize)
  canvas.addEventListener('webglcontextrestored',()=>{lastMirror=lastShadow=-1;request()})
  const touchPoint=new T.Vector3()
  let wakeIndex=0,lastWake=-2
  function disturbWater(e,strength){
    if(!state.entered||state.reduced||state.paused||state.travel>.49)return
    if(e.target.closest('button,a,input,#contact')||elapsedWeather-lastWake<.143&&strength<1)return
    touchPoint.set(e.clientX/w*2-1,1-e.clientY/h*2,.5).unproject(camera)
    touchPoint.sub(camera.position).normalize()
    if(touchPoint.y>-.064)return
    touchPoint.multiplyScalar(-camera.position.y/touchPoint.y).add(camera.position)
    if(touchPoint.distanceTo(camera.position)>29)return
    u.wakes.value[wakeIndex].set(touchPoint.x,touchPoint.z,elapsedWeather,strength)
    wakeIndex=(wakeIndex+1)%u.wakes.value.length
    lastWake=elapsedWeather
  }
  addEventListener('pointermove',e=>{
    mx=e.clientX/w;my=e.clientY/h;active=true
    disturbWater(e,.43)
  },{passive:true})
  addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||e.target.closest('button,a,input,#mixer,dialog'))return
    mx=e.clientX/w;my=e.clientY/h;active=true
    if(state.unseal>.55&&state.turn<.05){state.held=true;state.pulse=performance.now()+155}
    disturbWater(e,1)
  },{passive:true})
  function reset(){active=state.held=false;state.pulse=0;mx=my=.5}
  addEventListener('blur',reset)
  document.addEventListener('pointerleave',reset)
  for(const name of ['pointerup','pointercancel'])addEventListener(name,e=>{state.held=false;if(e.pointerType==='touch')reset()})
  function precipitation(dt,i,opacity){
    ctx.clearRect(0,0,w,h)
    if(state.reduced||i!==0&&opacity<.05)return
    if(i===0){
      const a=1-step(state.travel,.015,.17)
      if(a<=0)return
      // Swifts coast between flaps at three different depths.
      ctx.strokeStyle='#251924'
      ctx.lineCap='round'
      const span=Math.min(h,w)
      for(let j=0;j<7;j++){
        const d=drops[j],speed=.007+.001*Math.sin(j)
        const px=w*((.72+(time*speed+.015*j)%1.36)%1.36-.18)+span*((x-.5)*.021+.42*state.travel)
        const py=h*(.356+Math.sin(j*15.3)*.016+Math.cos(time*.51+j)*.005-.005*j)+span*(y-.5)*.013
        const size=span*(.005+.002*Math.sin(j*1.8))
        const wing=size*(.35+.51*Math.sin(time*5.2+d.seed)*Math.max(0,Math.sin(time*1.6+j)))
        ctx.globalAlpha=a*.85
        ctx.lineWidth=Math.max(.65,size*.27)
        ctx.beginPath();ctx.moveTo(px-size,py-wing);ctx.quadraticCurveTo(px-size*.43,py-wing*.93,px,py)
        ctx.quadraticCurveTo(px+size*.51,py-wing*1.24,px+size,py-wing*1.16);ctx.stroke()
      }
      ctx.globalAlpha=1
      return
    }
    const snow=i!==0
    const n=Math.min(drops.length,Math.floor(w*h/(snow?1900:1300))+90)
    const flight=Math.sin(state.travel*Math.PI)
    const speed=.77*Math.min(h,950)*(snow?.084:1.04)
    const air=wind*.14+(snow?-.52:-.24)
    ctx.strokeStyle='#dca68c';ctx.fillStyle='#ffdfbb'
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

  function render(now){
    raf=0
    if(document.hidden)return
    const elapsed=last?now-last:16,dt=Math.min(.07,elapsed/1000)
    // Skip surplus frames on very high refresh displays while the camera is idle.
    if(elapsed<10.35&&!state.reduced&&!state.paused&&!state.warming&&state.entered){request();return}
    last=now
    const i=state.scene,reduce=state.reduced,cut=reduce?0:Math.exp(-((state.travel-.435)**2)/.014)
    if(!reduce){
      time+=dt
      const ease=1-Math.exp(-dt*5.2)
      x+=(.5+(mx-.5)*.51-x)*ease;y+=(.5+(my-.5)*.51-y)*ease
      wind+=((mx-x)*3.2-wind)*ease

    }else{x=y=.5}
    const passage=state.passage
    const route=state.route
    const gallery=state.slide>-1.12&&state.unseal<.83&&(passage>0||state.unseal>0)
    const glide=clamp(state.slide/(links.length-1),0,1)
    const sweep=passage*Math.sin(glide*Math.PI)
    const beat=reduce?0:state.levels?.[3]||0
    const framing=step(state.unseal,0,.81)
    if(!reduce)elapsedWeather+=dt
    u.t.value=elapsedWeather;u.sound.value=state.sample?.()||0
    u.mouse.value.set(x,y);u.station.value=Math.max(passage,step(route,.11,.16))
    u.eclipse.value=step(state.slide,links.length-1.4,links.length-.95)
    const p=state.travel
    const through=Math.sin(Math.PI*p)
    u.travel.value=p
    const pan=step(p,0,.51)
    const finish=step(glide,.73,1)
    const shift=mix((portrait?.07:.105)*Math.cos(glide*Math.PI),portrait?.015:.123,finish)
    const cx=(portrait?.5:mix(.762,.5,pan)+.162*framing)+passage*shift
    const cy=(portrait?.353-.059*p+.065*through:.438+.051*p+.018*through)-(portrait?.023:.05)*passage
    const scale=portrait?mix(Math.max(1.42,.64*h/w),Math.max(1.88,1.05*h/w),step(p,.1,.86)):Math.max(1,1.41*h/w)+framing*(.142+Math.max(0,1.68-w/h)*.49)
    camera.near=.08
    camera.fov=360/Math.PI*Math.atan(Math.tan(Math.PI*19/180)*scale*(1+.015*through+.012*sweep))
    camera.setViewOffset(w,h,(.5-cx)*w,(.5-cy)*h,w,h)
    u.focus.value.set(cx,1-cy)
    const nearPhone=portrait?1-step(p,0,.4):0
    const orbit=(x-.5)*(.029+.138*p-.014*nearPhone)+Math.sin(elapsedWeather*.19)*(.001+.0015*p)
    const lift=(y-.5)*(.53+.56*p-.47*nearPhone)+Math.sin(elapsedWeather*.45)*(.038-.029*nearPhone)
    const yaw=.48+orbit
    const pitch=Math.atan2(3.72-lift,21.45)-.027*Math.sin(Math.PI*pan)
    path.getPoint(p,camera.position)
    // Arc gently around the subject without losing it when the visitor
    // pauses to look around. The cable stays on the right of the lens.
    base.set(Math.sin(yaw)*21.45,2,Math.cos(yaw)*21.45).sub(quay)
    camera.position.addScaledVector(base,1-pan)
    camera.position.addScaledVector(east,pan*(orbit*14))
    camera.position.addScaledVector(east,passage*(-4.9+1.6*glide)-2.01*sweep)
    camera.position.y+=lift+passage*(.81+.32*Math.cos(glide*Math.PI*2))
    bearing.subVectors(sunCenter,camera.position).normalize()
    track.set(-Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw)).normalize().lerp(bearing,step(p,.015,.61)).normalize()
    aim.copy(camera.position).addScaledVector(track,camera.position.distanceTo(sunCenter))
    u.drift.value.set((.48-yaw)*.62,(pitch-.17)*.44)
    aim.x+=(x-.5)*(.23-.18*nearPhone)
    aim.y-=(y-.5)*(.17-.13*nearPhone)
    camera.lookAt(aim)
    const roll=-.009*through
    camera.rotateZ(roll)
    camera.updateMatrixWorld()
    const source=gallery?passes.layout(w,h,state,x,y,elapsedWeather,dt):null
    letters.mesh.visible=false
    island.visible=p<.58
    station.halo.material.uniforms.power.value=.63+.42*Math.cos(elapsedWeather*2.87)+(reduce?0:u.sound.value*.78)
    fog.visible=false
    shadows()
    // Render a reflected view of the island, then project it onto the displaced water mesh.
    const inMotion=through>.001
    if((p<.76)&&(inMotion||reduce||time-lastMirror>1/40)){
      lastMirror=time
      reflection.copy(camera)
      reflection.position.y=-camera.position.y
      reflection.lookAt(aim.x,-aim.y,aim.z)
      reflection.rotateZ(-roll)
      reflection.updateMatrixWorld()
      u.mirrorMatrix.value.multiplyMatrices(reflection.projectionMatrix,reflection.matrixWorldInverse)
      sea.visible=false
      renderer.setRenderTarget(rt)
      renderer.render(scene,reflection)
      renderer.setRenderTarget(null)
    }
    sea.visible=p<.76
    fog.visible=cut>.01
    u.cut.value=cut
    letters.update(route)
    if(state.studio<1)renderer.render(scene,camera)
    if(source||state.unseal>0)field.prepare(w,h,state,source,time,dt,mx,my,active)
    if(gallery)passes.render(state,elapsedWeather)
    if(source||state.unseal>0)field.draw()
    if(!body.classList.contains('ready'))body.classList.add('ready')
    precipitation(dt,i,passage*(.38+.14*beat))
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
  // Compile the landscape, cards and liquid before revealing the entry button.
  request.warm=async ()=>{
    await passes.ready
    state.warming=true
    cancelAnimationFrame(raf)
    raf=0
    try{
      for(const [sceneIndex,travel,passage] of [[0,0,0],[1,.175,1],[1,.433,1],[2,1,0]]){
        await new Promise(resolve=>requestAnimationFrame(resolve))
        Object.assign(state,{scene:sceneIndex,travel,passage,slide:travel===.433?links.length-1:0,studio:travel===1?1:0,unseal:travel===1?1:0,route:passage?.112:travel?.426:0})
        last=0
        render(performance.now())
      }
    }finally{
      Object.assign(state,{scene:0,travel:0,passage:0,slide:0,studio:0,unseal:0,route:0})
      last=0
      lastMirror=lastShadow=-1
      render(performance.now())
      state.warming=false
    }
  }
  function request(){if(!raf)raf=requestAnimationFrame(render)}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){last=0;request()}})
  resize()
  return request
}
