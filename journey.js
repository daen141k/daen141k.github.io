export function bindJourney({state,frames,root,request,t,paintNav,inspect,release,closeContact,drawer,deck,$,all}){
  const smooth=v=>v*v*(3-2*v)
  // The playhead belongs to the visitor. A wheel step or swipe can be
  // reversed mid-flight. Only explicit navigation animates to a landmark.
  const stops=[0,.426,1]
  const clamp=v=>Math.min(1,Math.max(0,v))
  const ramp=(x,a,b)=>smooth(clamp((x-a)/(b-a)))
  let here=0,goal=0,flight=null,last=0,frameId=0
  const main=$('main'),rail=$('#route')
  const reduced=()=>state.reduced||document.body.classList.contains('no-gl')
  function compose(x){
    const scene=x<.258?0:x<.762?1:2
    here=state.route=x
    state.travel=ramp(x,.032,.412)
    state.aperture=ramp(x,.466,.611)
    state.closeup=ramp(x,.655,.996)
    if(scene!==state.scene){
      state.scene=scene
      paintNav()
      $('#announce').textContent=t(['profile','projects','music'][scene])
    }
    if(state.inspect!==(x>.541&&x<.752))inspect(x>.541&&x<.752)
    const middle=ramp(x,.318,.398)*(1-ramp(x,.616,.665))
    const disassemble=ramp(x,.49,.535)*(1-ramp(x,.554,.605))
    const visibility=[1-ramp(x,.005,.073),middle*(1-disassemble),ramp(x,.899,.985)]
    frames.forEach((f,i)=>{
      const alpha=visibility[i]
      if(f.style.opacity!==String(alpha))f.style.opacity=alpha
      f.inert=alpha<.002
    })
    $('#tune').inert=x>.086
    $('#tune').style.opacity=visibility[0]
    deck.hidden=x<.977
    $('#shade').style.setProperty('--alpine',Math.max(middle*(1-disassemble*.61),visibility[2]))
    root.style.setProperty('--path',x)
    if(!rail.matches(':active'))rail.value=Math.round(x*1000)
    const up=x>.974
    $('#scroll span').textContent=t(up?'return':'scroll')
    $('#scroll').setAttribute('aria-label',$('#scroll span').textContent)
    $('#scroll i').className='icon '+(up?'up':'down')
    root.classList.toggle('at-deck',x>.96)
    request()
  }
  function runFlight(now){
    frameId=0
    if(drawer.open){main.inert=false;goal=here;flight=null;last=0;return}
    const dt=last?Math.min(90,now-last):16
    last=now
    if(flight){
      const u=clamp((now-flight.start)/flight.duration)
      compose(flight.from+(goal-flight.from)*smooth(u))
      if(u<1){frameId=requestAnimationFrame(runFlight);return}
      flight=null
    }else if(Math.abs(here-goal)>.00008){
      compose(here+(goal-here)*(1-Math.exp(-dt/112)))
      frameId=requestAnimationFrame(runFlight)
      return
    }
    compose(goal)
    main.inert=false
    last=0
  }
  function moveTo(amount,animate=false){
    if(!state.entered||drawer.open)return
    closeContact()
    release()
    state.freeze=false
    goal=clamp(amount)
    flight=null
    main.inert=false
    if(reduced()){
      if(goal===.611&&document.body.classList.contains('no-gl'))goal=stops[1]
      compose(goal);return
    }
    if(animate&&Math.abs(goal-here)>.002){
      flight={from:here,start:performance.now(),duration:Math.min(6100,570+Math.abs(goal-here)*6150)}
      main.inert=true
    }
    if(!frameId)frameId=requestAnimationFrame(runFlight)
  }
  function go(i){
    if(i<0||i>2)return
    moveTo(stops[i],true)
  }
  all('[data-jump]').forEach(el=>el.onclick=async()=>{await hide();go(Number(el.dataset.jump))})
  all('[data-scene]').forEach(el=>el.onclick=()=>go(Number(el.dataset.scene)))
  $('#inspect').onclick=()=>moveTo(state.inspect?stops[1]:.611,true)
  $('#scroll').onclick=()=>moveTo(here>.974?0:here<.416?stops[1]:here<.60&&!reduced()?.611:1,true)
  let nextStep=0
  function scrub(distance){
    if(reduced()){
      if(performance.now()>nextStep&&Math.abs(distance)>5){
        nextStep=performance.now()+480
        go(state.scene+Math.sign(distance))
      }
      return
    }
    moveTo((flight?here:goal)+distance)
  }
  addEventListener('wheel',e=>{
    if(!state.entered||drawer.open||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
    const pixels=e.deltaY*(e.deltaMode===1?17:e.deltaMode===2?innerHeight:1)
    scrub(reduced()?pixels:Math.max(-.102,Math.min(.102,pixels/Math.max(3050,innerHeight*4))))
  },{passive:true})
  let swipe
  addEventListener('touchstart',e=>{
    const touch=e.touches[0]
    swipe=!drawer.open&&e.touches.length===1&&!e.target.closest('input,#tune,#contact')?{x:touch.clientX,y:touch.clientY,start:touch.clientY}:null
  },{passive:true})
  addEventListener('touchmove',e=>{
    if(!swipe||e.touches.length!==1)return
    const t=e.touches[0],distance=swipe.y-t.clientY
    if(Math.abs(swipe.start-t.clientY)<5&&!swipe.moved)return
    if(!swipe.moved&&Math.abs(swipe.x-t.clientX)>Math.abs(swipe.start-t.clientY))return
    swipe.moved=true
    swipe.y=t.clientY
    if(!reduced())scrub(distance/Math.max(1220,innerHeight*2.15))
  },{passive:true})
  addEventListener('touchend',()=>{
    if(swipe&&reduced()&&Math.abs(swipe.start-swipe.y)>40)scrub(swipe.start-swipe.y)
    swipe=null
  },{passive:true})
  addEventListener('touchcancel',()=>{swipe=null})
  rail.oninput=()=>moveTo(reduced()?stops[Math.round(rail.value/500)]:rail.value/1000)

  state.alignSection=()=>go(state.scene)
  return go
}
