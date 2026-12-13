const $=q=>document.querySelector(q)
function asset(a,key){
  if(!key)return
  if(key.startsWith('mp:'))return 'https://media.discordapp.net/'+key.slice(3)
  if(key.startsWith('spotify:'))return 'https://i.scdn.co/image/'+key.slice(8)
  if(key.startsWith('twitch:'))return 'https://static-cdn.jtvnw.net/previews-ttv/live_user_'+key.slice(7)+'-440x248.jpg'
  if(key.startsWith('youtube:'))return 'https://i.ytimg.com/vi/'+key.slice(8)+'/hqdefault.jpg'
  if(a.application_id)return 'https://cdn.discordapp.com/app-assets/'+a.application_id+'/'+key+'.png'
}
function text(el,tag,value){
  const node=document.createElement(tag)
  node.textContent=value
  el.append(node)
  return node
}
function duration(ms){
  const s=Math.floor(Math.max(0,ms)/1000),pad=n=>String(n).padStart(2,'0')
  return (s>=3600?Math.floor(s/3600)+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)
}
export function connectDiscord(t){
  let data,pending=false,clocks=[]
  const box=$('#activities')
  function render(){
    const status=data?.discord_status||'offline'
    const user=data?.discord_user
    document.body.dataset.status=user?status:'unknown'
    $('#status').textContent=user?'Discord / '+t(status):'Discord'
    $('#nick').textContent='daen141kk'
    $('#handle').textContent='@'+(user?.username||'daen141kk')
    const avatar=$('#avatar')
    avatar.hidden=!user?.avatar
    if(user?.avatar){
      const src='https://cdn.discordapp.com/avatars/'+user.id+'/'+user.avatar+'.png?size=128'
      if(avatar.src!==src)avatar.src=src
      avatar.onerror=()=>avatar.hidden=true
    }
    const custom=data?.activities?.find(a=>a.type===4)
    $('#dcState').textContent=user?[t(status),custom?.emoji?.name,custom?.state].filter(Boolean).join(' · '):t(data===undefined?'loading':'unavailable')
    box.replaceChildren()
    clocks=[]
    if(!user)return
    const spotify=data.listening_to_spotify&&data.spotify
    const acts=(data.activities||[]).filter(a=>a.type!==4&&!(spotify&&a.type===2&&(a.name==='Spotify'||a.id==='spotify:1')))
    if(spotify)acts.unshift({type:2,name:spotify.song,details:spotify.artist,state:spotify.album,cover:spotify.album_art_url,timestamps:spotify.timestamps,track:spotify.track_id})
    if(!acts.length)box.textContent=t('empty')
    for(const a of acts){
      const row=document.createElement('div')
      row.className='activity'
      const img=a.cover||asset(a,a.assets?.large_image)
      if(img?.startsWith('https://')){
        const pic=new Image()
        pic.alt='';pic.src=img;pic.onerror=()=>pic.remove()
        row.append(pic)
      }
      const col=document.createElement('div')
      row.append(col);box.append(row)
      text(col,'span',t(['playing','streaming','listening','watching',null,'competing'][a.type]||'activity')+(a.track?' · Spotify':''))
      const title=text(col,a.track?'a':'strong',a.name)
      if(a.track){
        title.href='https://open.spotify.com/track/'+encodeURIComponent(a.track)
        title.target='_blank';title.rel='noopener'
      }
      for(const line of new Set([a.details,a.state,a.assets?.large_text].filter(Boolean)))text(col,'span',line)
      const {start,end}=a.timestamps||{}
      if(start){
        const bar=end>start?text(col,'progress',''):null
        const time=text(col,'time','')
        clocks.push(()=>{
          const age=Date.now()-start
          if(bar){
            bar.max=end-start;bar.value=Math.max(0,age)
            time.textContent=duration(Math.min(age,end-start))+' / '+duration(end-start)
          }else time.textContent=duration(age)
        })
      }
    }
    clocks.forEach(fn=>fn())
  }
  async function load(){
    if(pending||document.hidden)return
    pending=true
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8500)
    try{
      const response=await fetch('https://api.lanyard.rest/v1/users/925441374000660490',{signal:controller.signal,cache:'no-store'})
      const json=await response.json()
      data=response.ok&&json.success?json.data:null
    }catch{data=null}
    finally{clearTimeout(timeout);pending=false}
    render()
  }
  load()
  setInterval(load,20000)
  document.addEventListener('visibilitychange',load)
  setInterval(()=>{if($('#drawer').open&&!$('#presence').hidden)clocks.forEach(fn=>fn())},1000)
  return {render}
}
