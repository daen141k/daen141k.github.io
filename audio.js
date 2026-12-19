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
  media.volume=volume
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
      source.connect(analyser).connect(gain).connect(ctx.destination)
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
    if(e.target.closest?.('#sound'))return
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
  const bars=[...document.querySelectorAll('.wave i')]
  let lastMeter=0
  state.levels=new Float32Array(24)
  state.sample=()=>{
    if(analyser&&state.playing)analyser.getByteFrequencyData(data)
    for(let i=0;i<24;i++){
      const bin=Math.round(1+i*.7+i*i*.066)
      const level=analyser&&state.playing?Math.max(0,(data[bin]-42)/195):0
      state.levels[i]+=(level-state.levels[i])*.28
    }
    const now=performance.now()
    if(now-lastMeter>42&&analyser&&!state.reduced){
      lastMeter=now
      bars.forEach((bar,i)=>{
        const offset=i*2
        const level=Math.max(state.levels[offset],state.levels[offset+1],state.levels[offset+2])
        bar.style.setProperty('--level',(.25+1.15*level).toFixed(2))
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
