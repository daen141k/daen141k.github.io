export function bindJourney({state,frames,root,request,t,paintNav,inspect,hide,closeContact,drawer,passes,$,all}){
  const smooth=v=>v*v*(3-2*v)
  // The playhead belongs to the visitor. A wheel step or swipe can be
  // reversed mid-flight. Only explicit navigation animates to a landmark.
  const stops=[0,.426,.9]
  const interval=.118
  const stop=i=>stops[2]+interval*i
  const lastPass=passes.length-1
  const end=state.end=stop(lastPass)
  const clamp=v=>Math.min(1,Math.max(0,v))
  const ramp=(x,a,b)=>smooth(clamp((x-a)/(b-a)))
  let speed=0,here=0,goal=0,flight=null,last=0,frameId=0
  const main=$('main'),rail=$('#route')
  const reduced=()=>state.reduced||document.body.classList.contains('no-gl')
  rail.max=Math.round(end*1000)
  const prev=$('#previous'),next=$('#following'),current=$('#current')
  let selected=-1,settleTimer,focusPass=false
  function select(index){
    if(index===selected)return
    selected=index
    passes.forEach((link,i)=>{
      link.tabIndex=i===index?0:-1
      link.toggleAttribute('data-selected',index===i)
    })
    current.href=passes[index].href
    current.firstChild.textContent=passes[index].firstChild.textContent
    prev.disabled=index===0
    next.disabled=index===lastPass
  }
  select(0)
  function compose(x){
    const scene=x<.274?0:x<.762?1:2
    here=state.route=x
    state.travel=ramp(x,.012,.418)
    state.aperture=ramp(x,.463,.611)
    state.closeup=ramp(x,.655,.90)
    const slide=clamp((x-stops[2])/(end-stops[2]))*lastPass
    // A little more travel near each face keeps names legible at low speed.
    state.slide=slide-.066*Math.sin(2*Math.PI*slide)
    select(Math.round(state.slide))
    if(scene!==state.scene){
      state.scene=scene
      paintNav()
      $('#announce').textContent=t(['profile','projects','social'][scene])
    }
    if(state.inspect!==(x>.541&&x<.752))inspect(x>.541&&x<.752)
    // The title and the ruler never sit over the moving front glass.
    const arrival=ramp(x,.339,.38)
    const close=ramp(x,.477,.514)
    const open=ramp(x,.565,.594)
    const exit=ramp(x,.621,.653)
    frames[1].classList.toggle('inside',x>.541)
    const middle=arrival*(1-close+open)*(1-exit)
    const gallery=ramp(x,.853,.897)
    const visibility=[1-ramp(x,.011,.058),middle,gallery]
    frames.forEach((f,i)=>{
      const reveal=visibility[i]
      const opacity=ramp(reveal,.04,.68)
      f.style.opacity=opacity
      f.style.setProperty('--reveal',reveal)
      f.inert=opacity<.65
    })
    $('#shade').style.setProperty('--alpine',arrival*(1-exit))
    $('#shade').style.setProperty('--dusk',ramp(x,.18,.32)*(1-ramp(x,.57,.642)))
    $('#shade').style.setProperty('--letterbox',ramp(x,.44,.54)*(1-ramp(x,.79,.855)))
    root.style.setProperty('--path',x/end)
    if(!rail.matches(':active')&&document.activeElement!==rail)rail.value=Math.round(x*1000)
    const up=x>end-.002
    $('#scroll span').textContent=t(up?'return':'scroll')
    $('#scroll').setAttribute('aria-label',$('#scroll span').textContent)
    $('#scroll i').className='icon '+(up?'up':'down')
    request()
  }
  function runFlight(now){
    frameId=0
    if(drawer.open){main.inert=false;goal=here;flight=null;last=speed=0;return}
    const dt=last?Math.min(90,now-last):16
    last=now
    if(flight){
      const u=clamp((now-flight.start)/flight.duration)
      compose(flight.from+(goal-flight.from)*smooth(u))
      if(u<1){frameId=requestAnimationFrame(runFlight);return}
      flight=null
    }else if(Math.abs(here-goal)>.000044||Math.abs(speed)>.000001){
      // Analytic critically damped tracking. Wheel bursts share velocity,
      // including while reversing direction on a precision touchpad.
      const k=.0175,distance=here-goal,decay=Math.exp(-k*dt)
      const momentum=speed+k*distance
      speed=(speed-k*momentum*dt)*decay
      compose(Math.max(0,Math.min(end,goal+(distance+momentum*dt)*decay)))
      frameId=requestAnimationFrame(runFlight)
      return
    }
    speed=0
    compose(goal)
    rail.value=Math.round(goal*1000)
    main.inert=false
    if(focusPass)passes[selected].focus({preventScroll:true})
    focusPass=false
    last=0
  }
  function moveTo(amount,animate=false){
    clearTimeout(settleTimer)
    if(!state.entered||drawer.open)return
    closeContact()
    state.freeze=false
    goal=Math.max(0,Math.min(end,amount))
    flight=null
    main.inert=false
    if(reduced()){
      cancelAnimationFrame(frameId)
      frameId=speed=last=0
      if(goal===.611&&document.body.classList.contains('no-gl'))goal=stops[1]
      compose(goal);rail.value=Math.round(goal*1000);return
    }
    if(animate&&Math.abs(goal-here)>.002){
      speed=0
      const span=Math.abs(goal-here)
      const duration=here>.86&&goal>=stops[2]?Math.min(1750,310+span*3200):Math.min(5350,560+span*5710)
      flight={from:here,start:performance.now(),duration}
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
  function advance(dir){
    const from=Math.round((goal-stops[2])/interval)
    const target=Math.min(lastPass,Math.max(0,from+dir))
    if(dir<0&&goal<=stops[2]+.01){go(1);return}
    focusPass=document.activeElement.matches('.social-pass')
    moveTo(stop(target),true)
    if(focusPass&&reduced()){passes[target].focus({preventScroll:true});focusPass=false}
  }
  state.nextPass=advance
  state.goEnd=()=>moveTo(end,true)
  prev.onclick=()=>advance(-1)
  next.onclick=()=>advance(1)
  $('#scroll').onclick=()=>{
    if(here>end-.002)go(0)
    else if(here<.416)go(1)
    else if(here<.60&&!reduced())moveTo(.611,true)
    else if(here<.89)go(2)
    else advance(1)
  }
  let nextStep=0
  function scrub(distance){
    if(reduced()){
      if(performance.now()>nextStep&&Math.abs(distance)>5){
        nextStep=performance.now()+480
        if(state.scene===2)advance(Math.sign(distance))
        else go(state.scene+Math.sign(distance))
      }
      return
    }
    moveTo((flight?here:goal)+distance)
  }
  addEventListener('wheel',e=>{
    if(!state.entered||drawer.open||e.ctrlKey)return
    const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY)
    if(horizontal&&state.scene!==2)return
    const pixels=(horizontal?e.deltaX:e.deltaY)*(e.deltaMode===1?17:e.deltaMode===2?innerHeight:1)
    const scale=horizontal?Math.min(3540,innerWidth*3.8):Math.max(3540,innerHeight*3.4)
    scrub(reduced()?pixels:Math.max(-.102,Math.min(.102,pixels/scale)))
    if(!reduced()&&goal>stops[2]-.024){
      // A resting card settles only at the end of a wheel gesture. Slow
      // continuous scroll and deliberate positions on the rail stay free.
      settleTimer=setTimeout(()=>{
        const landing=stop(Math.max(0,Math.round((goal-stops[2])/interval)))
        if(!drawer.open&&!flight&&!swipe&&!drag&&Math.abs(landing-goal)<interval*.115)moveTo(landing)
      },320)
    }
  },{passive:true})
  let swipe,drag
  const holder=$('#passes')
  let blockClick=false
  holder.addEventListener('pointerdown',e=>{
    clearTimeout(settleTimer)
    blockClick=false
    if(e.pointerType!=='mouse'||e.button!==0||!e.target.closest('a'))return
    drag={x:e.clientX,from:here,id:e.pointerId}
  })
  addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(!(e.buttons&1)){drop(e);return}
    const delta=drag.x-e.clientX
    if(!blockClick&&Math.abs(delta)<6)return
    if(!blockClick){
      holder.classList.add('dragging')
      blockClick=true
    }
    const distance=delta/Math.min(innerWidth*.67,innerHeight*.45)
    if(!reduced())moveTo(Math.max(stops[2],drag.from+interval*distance))
  })
  function drop(e){
    if(!drag||e.pointerId!==drag.id)return
    if(blockClick){
      holder.classList.remove('dragging')
      const delta=drag.x-e.clientX
      const slot=Math.round((drag.from-stops[2])/interval)
      let target=reduced()?slot:Math.round((goal-stops[2])/interval)
      if(Math.abs(delta)>50&&target===slot)target+=Math.sign(delta)
      moveTo(stop(Math.max(0,Math.min(lastPass,target))),true)
    }
    drag=null
  }
  addEventListener('pointerup',drop)
  addEventListener('pointercancel',drop)
  addEventListener('blur',()=>{drag=null;holder.classList.remove('dragging')})
  holder.addEventListener('click',e=>{
    if(blockClick&&e.detail)e.preventDefault()
    blockClick=false
  },true)
  addEventListener('touchstart',e=>{
    clearTimeout(settleTimer)
    const touch=e.touches[0]
    blockClick=false
    swipe=!drawer.open&&e.touches.length===1&&!e.target.closest('input,#contact')?
      {x:touch.clientX,y:touch.clientY,startX:touch.clientX,startY:touch.clientY,from:here}:null
  },{passive:true})
  addEventListener('touchmove',e=>{
    if(!swipe||e.touches.length!==1)return
    const t=e.touches[0]
    if(!swipe.moved){
      const dx=Math.abs(swipe.x-t.clientX),dy=Math.abs(swipe.y-t.clientY)
      if(Math.max(dx,dy)<6)return
      if(dx>dy&&state.scene!==2)return
      swipe.horizontal=dx>dy
      swipe.moved=true
    }
    const distance=swipe.horizontal?swipe.x-t.clientX:swipe.y-t.clientY
    swipe.x=t.clientX;swipe.y=t.clientY
    if(!reduced())scrub(swipe.horizontal?distance*interval/(innerWidth*.7):distance/Math.max(1490,innerHeight*2.56))
  },{passive:true})
  addEventListener('touchend',()=>{
    if(swipe?.moved){
      blockClick=true
      const d=swipe.horizontal?swipe.startX-swipe.x:swipe.startY-swipe.y
      if(reduced()&&Math.abs(d)>40)scrub(d)
      else if(!reduced()&&goal>=stops[2]-.026){
        let index=Math.round((goal-stops[2])/interval)
        const start=Math.round((swipe.from-stops[2])/interval)
        if(swipe.from>=stops[2]&&index===start&&Math.abs(d)>55)index+=Math.sign(d)
        moveTo(stop(Math.max(0,Math.min(lastPass,index))),true)
      }
    }
    swipe=null
  },{passive:true})
  addEventListener('touchcancel',()=>{swipe=null})
  rail.oninput=()=>{
    const x=Number(rail.value)/1000
    if(!reduced()){moveTo(x);return}
    moveTo(x<.21?0:x<.66?stops[1]:stop(Math.max(0,Math.round((x-stops[2])/interval))))
  }
  state.alignSection=()=>state.scene===2?moveTo(stop(selected)):go(state.scene)
  return go
}
