export function createAudio(state,changed){
  const media=document.querySelector('#player')
  const url='assets/music/psiblades.m4a'
  async function preload(){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(10000)})
      if(!response.ok)throw Error(response.status)
      media.src=URL.createObjectURL(await response.blob())
    }catch{media.src=url}
    media.load()
  }
  let desired=true,ctx,analyser,data,gain,windGain,attempt=0,volume=.26
  const level=document.querySelector('#volume')
  const panel=document.querySelector('#mixer')
  const readout=document.querySelector('#vol-readout')
  function setVolume(value,persist=true){
    const percent=Math.max(0,Math.min(100,Math.round(value)))
    volume=percent/100
    level.value=percent
    level.setAttribute('aria-valuetext',percent+'%')
    readout.textContent=String(percent).padStart(2,'0')
    panel.style.setProperty('--volume',percent+'%')
    if(gain){
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(volume,ctx.currentTime,.018)
    }else media.volume=volume
    if(persist)try{localStorage.setItem('bio-volume',String(percent))}catch{}
  }
  let saved
  try{saved=localStorage.getItem('bio-volume')}catch{}
  setVolume(saved!==null&&Number.isFinite(Number(saved))?Number(saved):26,false)
  level.oninput=()=>setVolume(level.valueAsNumber)
  panel.addEventListener('wheel',e=>{
    if(e.ctrlKey||!e.deltaY)return
    e.preventDefault()
    setVolume(level.valueAsNumber-Math.sign(e.deltaY)*3)
  },{passive:false})
  function notify(){state.playing=!media.paused&&!media.ended;if(windGain&&!state.playing)windGain.setTargetAtTime(0,ctx.currentTime,.028);changed()}
  function meter(){
    if(!window.AudioContext)return
    if(!ctx)try{ctx=new AudioContext()}catch{return}
    if(ctx.state!=='running'){
      ctx.resume().then(()=>{if(ctx.state==='running'&&!analyser)meter()}).catch(()=>{})
      return
    }
    // Leave direct playback alone while Web Audio is suspended by autoplay policy.
    if(!analyser){
      const source=ctx.createMediaElementSource(media)
      analyser=ctx.createAnalyser()
      analyser.fftSize=1024
      analyser.smoothingTimeConstant=.83
      data=new Uint8Array(analyser.frequencyBinCount)
      gain=ctx.createGain();gain.gain.value=volume
      // Keep tempo and the centre image fixed. Only a short filtered
      // reflection follows the card, and only while the camera is moving.
      const shelf=ctx.createBiquadFilter()
      shelf.type='highshelf'
      shelf.frequency.value=3000
      source.connect(analyser).connect(shelf).connect(gain).connect(ctx.destination)
      const band=ctx.createBiquadFilter(),echo=ctx.createDelay(.25),send=ctx.createGain()
      band.type='bandpass'
      band.frequency.value=1450
      band.Q.value=.49
      echo.delayTime.value=.12
      send.gain.value=0
      const pan=ctx.createStereoPanner?.()
      analyser.connect(band).connect(echo).connect(send)
      if(pan)send.connect(pan).connect(gain)
      else send.connect(gain)
      let previous=0,lastTime=0,moving=false
      state.mixFlight=()=>{
        const now=ctx.currentTime,dt=now-lastTime
        const velocity=(state.position-previous)/Math.max(dt,.009)
        previous=state.position;lastTime=now
        const strength=state.reduced||!state.playing||dt>.15?0:Math.min(1,Math.abs(velocity)*3.6)
        if(!moving&&strength<.01)return
        moving=strength>=.01
        const slide=state.passage
        const rim=Math.sin(Math.PI*state.slide)**2
        const depth=(moving?strength:0)*(1-slide*.76*(1-rim))
        const glide=(p,v)=>p.setTargetAtTime(v,now,moving?.045:.115)
        glide(shelf.gain,-depth*(3.25+1.9*state.unseal))
        glide(send.gain,.165*depth)
        if(pan)glide(pan.pan,slide*Math.sin(2*Math.PI*state.slide)*-.79)
      }
      const length=ctx.sampleRate*24,buffer=ctx.createBuffer(1,length,ctx.sampleRate),samples=buffer.getChannelData(0)
      let brown=0
      for(let i=0;i<length;i++){brown=(brown+.07*(Math.random()*2-1))/1.07;samples[i]=brown*1.35}
      const noise=ctx.createBufferSource()
      noise.buffer=buffer;noise.loop=true
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass';filter.frequency.value=260;filter.Q.value=.45
      const wind=ctx.createGain()
      wind.gain.value=.0007
      noise.connect(filter).connect(wind).connect(gain)
      noise.start()
      windGain=wind.gain
      media.volume=1
    }
  }
  async function start(){
    const token=++attempt
    if(!state.entered||!desired||document.hidden)return
    try{
      if(!ctx)meter()
      await media.play()
      if(token!==attempt||!desired)return
      notify()
    }catch(error){
      if(token!==attempt)return
      if(error.name!=='NotAllowedError'&&error.name!=='AbortError')state.audioError=true
      notify()
    }
  }
  function toggle(){
    if(!media.paused){desired=false;attempt++;media.pause();notify()}
    else{desired=true;meter();start()}
  }
  media.onplaying=()=>{
    media.autoplay=false
    if(!desired||document.hidden){media.pause();return}
    state.audioError=false;notify();meter()
  }
  media.onpause=notify
  media.loop=true
  media.onerror=()=>{state.audioError=true;notify()}
  function wake(e){
    if(e.target.closest?.('#mixer'))return
    if(!state.entered||!desired||state.audioError)return
    meter()
    if(media.paused)start()
  }
  for(const name of ['pointerdown','pointerup','keydown','touchend','wheel'])
    addEventListener(name,wake,{passive:true,capture:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){attempt++;media.pause();ctx?.suspend()}
    else if(desired&&state.entered){meter();start()}
  })
  const bars=panel.querySelectorAll('.meter b')
  let lastMeter=0
  state.levels=new Float32Array(24)
  state.sample=()=>{
    state.mixFlight?.()
    if(analyser&&state.playing)analyser.getByteFrequencyData(data)
    for(let i=0;i<24;i++){
      const bin=Math.round(1+i*.7+i*i*.066)
      const level=analyser&&state.playing?Math.max(0,(data[bin]-42)/195):0
      state.levels[i]+=(level-state.levels[i])*.28
    }
    const tick=performance.now()
    if(tick-lastMeter>64&&state.playing&&!state.reduced){
      lastMeter=tick
      bars.forEach((bar,i)=>{
        const strength=Math.min(1,state.levels[2+i*3]*1.4)
        bar.style.transform='scaleY('+(.16+strength*(.84-.13*Math.abs(2-i))).toFixed(2)+')'
      })
    }
    if(ctx&&windGain&&ctx.state==='running'){
      const now=ctx.currentTime,alpine=Math.max(0,Math.min(1,(state.travel-.12)/.5))
      if(state.playing)windGain.setTargetAtTime(.001+alpine*.0019,now,1.8)
    }
    return state.levels[3]
  }
  return {toggle,start,preload}
}
