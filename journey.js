export function bindJourney({state,frames,root,request,t,paintNav,inspect,hide,closeContact,drawer,passes,$,all}){
  const smooth=v=>v*v*(3-2*v)
  // The playhead belongs to the visitor. A wheel step or swipe can be
  // reversed mid-flight. Only explicit navigation animates to a landmark.
  const first=.2,interval=.125
  const stop=i=>first+interval*i
  const lastPass=passes.length-1,finalCard=stop(lastPass)
  const dial=finalCard+.35,end=state.end=dial+.185
  const stops=[0,first,dial]
  const nearest=x=>Math.min(lastPass,Math.max(0,Math.round((x-first)/interval)))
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
    next.setAttribute('aria-label',index===lastPass?'17:83':t('next'))
    current.lastElementChild.className='icon '+(index===lastPass?'down':'up-right')
  }
  const revealDial=e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
    e.preventDefault()
    go(2)
  }
  passes[lastPass].addEventListener('click',revealDial)
  current.addEventListener('click',e=>{if(selected===lastPass)revealDial(e)})
  select(0)
  function compose(x){
    here=state.position=x
    const scene=x<first-.075?0:x<finalCard+.087?1:2
    const slide=(x-first)/interval
    state.slide=Math.min(lastPass,slide)
    state.unseal=clamp((x-finalCard)/.35)
    select(nearest(x))
    // Preserve the dial's optical timing independently of the number of profiles.
    const glide=clamp(slide/lastPass)
    const climb=state.unseal
    const route=state.route=x<first?.112*x/first:
      x<finalCard?.112+.048*glide:.16+.266*climb+Math.max(0,x-dial)
    state.passage=ramp(x,.054,first)*(1-ramp(x,finalCard,finalCard+.137))
    state.travel=x<first?.175*ramp(x,.034,first):.175+.258*glide+.567*smooth(climb)
    state.aperture=ramp(route,.463,.611)
    if(scene!==state.scene){
      state.scene=scene
      paintNav()
      $('#announce').textContent=t(['profile','social','projects'][scene])
    }
    const inside=route>.541
    if(state.inspect!==inside)inspect(inside)
    frames[2].classList.toggle('inside',inside)
    const arrival=ramp(route,.339,.38)
    const middle=arrival*(1-ramp(route,.477,.514)+ramp(route,.565,.594))
    const gallery=ramp(x,first-.078,first-.021)*(1-ramp(climb,0,.18))

    const visibility=[1-ramp(route,.006,.04),gallery,middle]
    frames.forEach((f,i)=>{
      const reveal=visibility[i]
      const opacity=ramp(reveal,.04,.68)
      f.style.opacity=opacity
      f.style.setProperty('--reveal',reveal)
      f.inert=opacity<.65
    })
    $('#shade').style.setProperty('--alpine',arrival)
    $('#shade').style.setProperty('--dusk',ramp(route,.278,.39)*(1-ramp(route,.57,.642)))
    $('#shade').style.setProperty('--letterbox',ramp(route,.44,.54))
    root.style.setProperty('--path',x/end)
    if(!rail.matches(':active')&&document.activeElement!==rail)rail.value=Math.round(x*1000)
    const up=x>end-.002||document.body.classList.contains('no-gl')&&x>=dial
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
      const k=.0148,distance=here-goal,decay=Math.exp(-k*dt)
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
      if(goal===end&&document.body.classList.contains('no-gl'))goal=dial
      compose(goal);rail.value=Math.round(goal*1000);return
    }
    if(animate&&Math.abs(goal-here)>.002){
      speed=0
      const span=Math.abs(goal-here)
      const duration=span<=.36?420+span*2820:Math.min(5300,1435+(span-.36)*4270)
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
  $('#inspect').onclick=()=>moveTo(state.inspect?dial:end,true)
  function advance(dir){
    const from=nearest(flight?goal:here)
    const target=from+dir
    if(target<0){go(0);return}
    if(target>lastPass){go(2);return}
    focusPass=document.activeElement.matches('.social-pass')
    moveTo(stop(target),true)
    if(focusPass&&reduced()){passes[target].focus({preventScroll:true});focusPass=false}
  }
  state.nextPass=advance
  state.goEnd=()=>moveTo(end,true)
  state.step=dir=>{
    if(state.scene===1)advance(dir)
    else if(state.scene===0){if(dir>0)go(1)}
    else if(dir<0)moveTo(here>dial+.02?dial:finalCard,true)
    else moveTo(here<dial-.002?dial:end,true)
  }
  prev.onclick=()=>advance(-1)
  next.onclick=()=>advance(1)
  $('#scroll').onclick=()=>{
    if(here>end-.002||document.body.classList.contains('no-gl')&&here>=dial)go(0)
    else state.step(1)
  }
  let nextStep=0,wheelStart=0,lastWheel=-Infinity
  function scrub(distance){
    if(reduced()){
      if(performance.now()>nextStep&&Math.abs(distance)>5){
        nextStep=performance.now()+480
        state.step(Math.sign(distance))
      }
      return
    }
    moveTo((flight?here:goal)+distance)
  }
  addEventListener('wheel',e=>{
    if(!state.entered||drawer.open||e.ctrlKey||e.target.closest('#mixer'))return
    const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY)
    if(horizontal&&state.scene!==1)return
    const pixels=(horizontal?e.deltaX:e.deltaY)*(e.deltaMode===1?17:e.deltaMode===2?innerHeight:1)
    const scale=horizontal?Math.min(3540,innerWidth*3.8):Math.max(3540,innerHeight*3.4)
    const now=performance.now()
    if(now-lastWheel>285)wheelStart=flight?here:goal
    lastWheel=now
    scrub(reduced()?pixels:Math.max(-.102,Math.min(.102,pixels/scale)))
    if(!reduced()&&goal>=first-.087&&goal<=finalCard+.092){
      // A paused wheel should never leave the profile beyond the edge of the frame.
      settleTimer=setTimeout(()=>{
        if(!drawer.open&&!flight&&!swipe&&!drag){
          let index=nearest(goal)
          const direction=Math.sign(goal-wheelStart)
          if(Math.abs(wheelStart-stop(index))<.002&&Math.abs(goal-wheelStart)>.017)index+=direction
          if(goal<first&&direction<0)index=-1
          if(goal>finalCard&&direction>0&&wheelStart>=finalCard-.025)index=lastPass+1
          if(index<0||index>lastPass){
            moveTo(index<0?0:dial,true)
          }else moveTo(stop(index),true)
        }
      },285)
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
    if(!reduced())moveTo(Math.min(finalCard,Math.max(first,drag.from+interval*distance)))
  })
  function drop(e){
    if(!drag||e.pointerId!==drag.id)return
    if(blockClick){
      holder.classList.remove('dragging')
      const delta=drag.x-e.clientX
      const slot=Math.round((drag.from-first)/interval)
      let target=reduced()?slot:Math.round((goal-first)/interval)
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
    swipe=!drawer.open&&e.touches.length===1&&!e.target.closest('input,#contact,#mixer')?
      {x:touch.clientX,y:touch.clientY,startX:touch.clientX,startY:touch.clientY,from:here}:null
  },{passive:true})
  addEventListener('touchmove',e=>{
    if(!swipe||e.touches.length!==1)return
    const t=e.touches[0]
    if(!swipe.moved){
      const dx=Math.abs(swipe.x-t.clientX),dy=Math.abs(swipe.y-t.clientY)
      if(Math.max(dx,dy)<6)return
      if(dx>dy&&state.scene!==1)return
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
      else if(!reduced()&&goal>=first-.085&&goal<=finalCard+.092){
        let index=Math.round((goal-first)/interval)
        const start=Math.round((swipe.from-first)/interval)
        if(swipe.from>=first-.001&&swipe.from<=finalCard+.001&&index===start&&Math.abs(d)>55)index+=Math.sign(d)
        moveTo(index<0?0:index>lastPass?dial:stop(index),true)
      }
    }
    swipe=null
  },{passive:true})
  addEventListener('touchcancel',()=>{swipe=null})
  rail.onchange=()=>{
    if(!reduced()&&goal>=first-.06&&goal<=finalCard+.06)moveTo(stop(nearest(goal)),true)
  }
  rail.oninput=()=>{
    const x=Number(rail.value)/1000
    if(!reduced()){moveTo(x);return}
    moveTo(x<first/2?0:x>dial+.09?end:x>(finalCard+dial)/2?dial:stop(nearest(x)))
  }
  state.alignSection=()=>state.scene===1?moveTo(stop(selected)):go(state.scene)
  return go
}
