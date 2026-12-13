const tracks=['Gymnopedie No 1','Gymnopedie No 2','Gymnopedie No 3','Long Note Two']
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
export function createAudio(state,changed,count){
  const media=document.querySelector('#player')
  const scrub=document.querySelector('#seek'), pos=document.querySelector('#position'),end=document.querySelector('#duration')
  const cachedTracks=new Map()
  const trackSource=index=>cachedTracks.get(index)??('assets/music/'+encodeURIComponent(tracks[index])+'.mp3')
  async function preload(){
    const signal=AbortSignal.timeout(22000)
    await Promise.allSettled(tracks.map(async (name,index)=>{
      const response=await fetch(trackSource(index),{signal})
      if(!response.ok)throw new Error(`Track unavailable: ${name}`)
      const file=await response.blob()
      cachedTracks.set(index,URL.createObjectURL(file))
    }))
    media.src=trackSource(0)
    media.load()
  }
  let track=0,desired=true,ctx,analyser,data,gain,windGain,stormGain,attempt=0,volume=.42
  media.volume=volume
  function notify(){state.playing=!media.paused&&!media.ended;changed()}
  function meter(){
    if(!window.AudioContext)return
    if(!ctx)ctx=new AudioContext()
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
      const length=ctx.sampleRate*5,buffer=ctx.createBuffer(1,length,ctx.sampleRate),samples=buffer.getChannelData(0)
      let brown=0
      for(let i=0;i<length;i++){brown=(brown+.025*(Math.random()*2-1))/1.025;samples[i]=brown*3.2}
      const noise=ctx.createBufferSource()
      noise.buffer=buffer;noise.loop=true
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass';filter.frequency.value=480;filter.Q.value=.55
      const slow=ctx.createOscillator(),breath=ctx.createGain(),wind=ctx.createGain()
      slow.type='sine';slow.frequency.value=.075;breath.gain.value=.18;wind.gain.value=.016
      slow.connect(breath).connect(wind.gain)
      noise.connect(filter).connect(wind).connect(ctx.destination)
      noise.start();slow.start()
      windGain=wind.gain
      const high=ctx.createBiquadFilter(),blow=ctx.createGain(),gale=ctx.createGain()
      high.type='bandpass';high.frequency.value=1250;high.Q.value=.45
      blow.gain.value=.028;gale.gain.value=0
      noise.connect(high).connect(gale).connect(ctx.destination)
      gale.gain.value=0
      stormGain=gale.gain
      media.volume=1
    }
  }
  async function start(){
    const token=++attempt
    if(!state.entered||!desired||document.hidden)return
    try{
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
  let dragging=false,seekToken=0,localAudio=null,loading=null
  function resetSeek(){
    seekToken++
    loading=null;dragging=false
    if(localAudio)URL.revokeObjectURL(localAudio)
    localAudio=null
  }
  function change(index){
    resetSeek()
    track=index;desired=true;state.audioError=false
    meter()
    media.src=trackSource(track)
    progress();start();changed()
  }
  function paintTime(seconds,length){
    pos.textContent=fmt(seconds)
    end.textContent=length?fmt(length):'–:––'
    scrub.value=length?Math.round(seconds/length*1000):0
    scrub.setAttribute('aria-valuetext',pos.textContent)
    scrub.style.setProperty('--played',(scrub.value/10)+'%')
  }
  function progress(){
    if(!dragging)paintTime(media.currentTime,Number.isFinite(media.duration)?media.duration:0)
  }
  // Some static servers ignore Range. A blob makes all offsets seekable even there.
  async function commitSeek(){
    const token=++seekToken
    const ratio=Number(scrub.value)/1000
    const length=media.duration
    if(!Number.isFinite(length)){dragging=false;return}
    const wasPlaying=!media.paused
    const buffered=media.seekable.length&&media.seekable.end(media.seekable.length-1)
    if(!cachedTracks.has(track)&&!localAudio&&(buffered<length-.5||['localhost','127.0.0.1'].includes(location.hostname))){
      try{
        loading??=fetch(media.src).then(r=>{if(!r.ok)throw Error();return r.blob()})
        const file=await loading
        if(token!==seekToken)return
        localAudio=URL.createObjectURL(file)
        media.src=localAudio
        media.currentTime=length*ratio
        if(wasPlaying&&desired)start()
      }catch{if(token!==seekToken)return;loading=null;media.currentTime=length*ratio}
    }else media.currentTime=ratio*length
    dragging=false
  }
  scrub.oninput=()=>{
    dragging=true
    if(Number.isFinite(media.duration))paintTime(scrub.value/1000*media.duration,media.duration)
  }
  scrub.onchange=commitSeek
  scrub.onpointercancel=()=>{dragging=false;progress()}
  scrub.onblur=()=>{if(dragging&&!loading)commitSeek()}
  media.ontimeupdate=media.ondurationchange=media.onseeked=progress
  media.onplaying=()=>{
    media.autoplay=false
    if(!desired||document.hidden){media.pause();return}
    state.audioError=false;notify();meter()
  }
  media.onpause=notify
  media.onended=()=>change((track+1)%count())
  media.onerror=()=>{state.audioError=true;notify()}
  function wake(e){
    if(e.target.closest?.('#sound,#play,#next,#prev,#unlock,#object,.tape'))return
    if(!state.entered||!desired||state.audioError)return
    meter()
    if(media.paused)start()
  }
  for(const name of ['pointerdown','pointerup','keydown','touchend','wheel'])
    addEventListener(name,wake,{passive:true,capture:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){attempt++;media.pause()}
    else if(desired)start()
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
    if(ctx&&windGain&&stormGain&&ctx.state==='running'){
      const now=ctx.currentTime,alpine=Math.max(0,Math.min(1,(state.travel-.12)/.5))
      windGain.setTargetAtTime(.016+alpine*.004,now,.55)
      stormGain.setTargetAtTime(alpine*.003,now,1.4)
    }
    return state.levels[3]
  }
  function stop(){
    seekToken++;dragging=false
    desired=false
    attempt++
    media.pause()
    media.currentTime=0
    progress()
    notify()
  }
  return {toggle,change,start,stop,preload,get index(){return track},set volume(v){
    volume=v
    if(gain)gain.gain.setTargetAtTime(v,ctx.currentTime,.024)
    else media.volume=v
  }}
}
