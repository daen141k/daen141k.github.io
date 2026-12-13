// The file is already loading before WebGL starts. Keep automatic start separate
// from explicit pause so that navigation can never unmute a paused track.
const tracks=['Gymnopedie No 1','Gymnopedie No 2','Gymnopedie No 3','Long Note Two']
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
export function createAudio(state,changed,count){
  const media=document.querySelector('#player')
  const scrub=document.querySelector('#seek'), pos=document.querySelector('#position'),end=document.querySelector('#duration')
  let track=0,desired=true,ctx,analyser,data,gain,attempt=0,volume=.42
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
      media.volume=1
    }
  }
  async function start(){
    const token=++attempt
    if(!desired||document.hidden)return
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
    media.src='assets/music/'+tracks[track]+'.mp3'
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
    if(!localAudio&&(buffered<length-.5||['localhost','127.0.0.1'].includes(location.hostname))){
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
    if(!desired||state.audioError)return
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
  return {toggle,change,start,stop,get index(){return track},set volume(v){
    volume=v
    if(gain)gain.gain.setTargetAtTime(v,ctx.currentTime,.024)
    else media.volume=v
  }}
}
