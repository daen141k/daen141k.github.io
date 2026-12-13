import {createScene} from './scene.js?v=21'
import {createAudio} from './audio.js?v=22'
import {connectDiscord} from './discord.js'

const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)]
const root=document.documentElement, drawer=$('#drawer'), frames=all('.frame')
const get=k=>{try{return localStorage.getItem(k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const words={
  channel:['Канал связи','Channel'],
  profile:['Профиль','Profile'],projects:['Проекты','Projects'],music:['Музыка','Music'],
  navigation:['Разделы','Sections'],menu:['Меню','Menu'],all:['Все ссылки','All links'],
  spring:['Один оборот стрелки длится 83 секунды. Зажми пружину, чтобы остановить ход.','One turn of the hand takes 83 seconds. Hold the spring to stop the movement.'],
  mechanism:['Механизм','Mechanism'],back:['К часам','Back'],inside:['Между ударами','Between beats'],frozen:['Пауза','Paused'],
  work:['Проект 01 / Белая мгла','Project 01 / Whiteout'],
  story:['На этом перевале в минуте 83 секунды. Зажми циферблат, чтобы замерло время.','A minute lasts 83 seconds on this pass. Press and hold the dial to freeze time.'],
  seek:['Позиция в записи','Playback position'],error:['Запись недоступна','Track unavailable'],
  launch:['Открыть проект','Visit project'],station:['Фонотека','Library'],choose:['Выбрать кассету','Select cassette'],
  now:['Моя активность','My activity'],prev:['Предыдущая запись','Previous track'],next:['Следующая запись','Next track'],
  stop:['Стоп','Stop'],play:['Слушать','Play'],pause:['Пауза','Pause'],volume:['Громкость','Volume'],
  tune:['Удерживайте, чтобы поймать сигнал','Hold to receive signal'],hold:['Удерживайте','Hold to tune'],
  scroll:['Листайте вниз','Scroll down'],return:['К началу','Back to start'],
  off:['Включить звук','Enable sound'],on:['Звук вкл','Sound on'],full:['На весь экран','Full screen'],
  exit:['Выйти из полноэкранного режима','Exit full screen'],close:['Закрыть','Close'],
  visit:['Открыть профиль','Open profile'],links:['Все ссылки','All links'],presence:['Discord','Discord'],secret:['Скрытый сигнал','Hidden signal'],
  decoded:['Станция отвечает. В шуме дождя спрятана четвёртая запись.','The station answers. A fourth track is hidden in the rain.'],
  listen:['Слушать Long Note Two','Play Long Note Two'],openDiscord:['Открыть Discord','Open Discord'],
  copy:['Скопировать','Copy'],copied:['Скопировано','Copied'],manual:['Выделите и скопируйте','Select and copy'],
  light:['Светлая тема','Light theme'],dark:['Тёмная тема','Dark theme'],
  still:['Меньше движения','Reduce motion'],motion:['Включить движение','Enable motion'],
  online:['В сети','Online'],idle:['Отошёл','Idle'],dnd:['Не беспокоить','Do not disturb'],offline:['Не в сети','Offline'],
  unavailable:['Статус недоступен','Status unavailable'],loading:['Получаю статус…','Checking status…'],
  empty:['Сейчас нет активностей','No current activity'],playing:['Играет','Playing'],streaming:['Стримит','Streaming'],
  listening:['Слушает','Listening'],watching:['Смотрит','Watching'],competing:['Соревнуется','Competing'],
  activity:['Активность','Activity'],loop:['Кассета','Cassette']
}
let english=(get('lang')||navigator.language).toLowerCase().startsWith('en')
const t=k=>words[k]?.[Number(english)]??k
const state={closeup:0,freeze:false,travel:0,track:0,scene:0,inspect:false,hold:0,paused:false,playing:false,entered:false,
  reduced:get('motion')?get('motion')==='reduced':matchMedia('(prefers-reduced-motion: reduce)').matches}
let light=get('theme')==='light',unlocked=get('signal141')==='1'
let panel='links',busy=false,closing=false
const request=createScene(state)
const audio=createAudio(state,paintAudio,()=>unlocked?4:3)
const discord=connectDiscord(t)
const accounts=[
  ['Telegram','@daen141kk','https://t.me/daen141kk'],
  ['GitHub','daen141k','https://github.com/daen141k'],
  ['Steam','daen141kk','https://steamcommunity.com/id/daen141kk'],
  ['FunPay','8174060','https://funpay.com/users/8174060/'],
  ['guns.lol','daen141kk','https://guns.lol/daen141kk'],
  ['Discord','daen141kk','https://discord.com/users/925441374000660490']
]
const profiles=all('.shortcuts a,.shortcuts button')
const contact=$('#contact')
const closeContact=(restore=false)=>{
  if(contact.hidden)return
  const trigger=profiles[state.channel]
  trigger.setAttribute('aria-expanded','false')
  contact.hidden=true
  state.channel=-1
  if(restore)trigger.focus({preventScroll:true})
  request()
}
let measuredWidth=0,measuredHeight=0
new ResizeObserver(()=>{
  measuredWidth=contact.offsetWidth
  measuredHeight=contact.offsetHeight
  request()
}).observe(contact)
function placeContact(px,py,radius,topOfSign){
  if(contact.hidden)return
  const margin=14, width=measuredWidth
  const left=Math.max(margin,Math.min(innerWidth-margin-width,px-width*.5))
  const high=(topOfSign??py-radius*2.9)-measuredHeight-18
  const side=innerHeight<480&&innerWidth>730
  const top=side?(innerHeight-measuredHeight)/2:Math.max(9,Math.min(py-radius-14-measuredHeight,Math.max(high,innerHeight<520?10:64)))
  const xpos=side?innerWidth-width-22:left
  contact.classList.toggle('beside',side)
  contact.style.transform='translate3d('+Math.round(xpos)+'px,'+Math.round(top)+'px,0)'
  contact.style.setProperty('--pin',Math.max(20,Math.min(px-left,width-20))+'px')
}
state.placeContact=placeContact
function openContact(i,[name,id,url],keyboard){
  if(busy||drawer.open)return
  const repeated=state.channel===i
  closeContact()
  if(repeated)return
  state.channel=i
  const link=profiles[i],box=link.getBoundingClientRect()
  link.setAttribute('aria-expanded','true')
  $('#serviceIcon').className='icon '+name.toLowerCase()
  $('#channelNumber').textContent='0'+(i+1)+' / 04'
  $('#contactTitle').textContent=name
  $('#contactId').textContent=id
  $('#visit').href=url
  $('#copyContact').onclick=()=>copyId(id,$('#copyContact'),$('#contactId'),$('#copyNotice'))
  $('#copyNotice').textContent=''
  $('#copyContact i').className='icon copy'
  $('#contactActivity').hidden=name!=='Discord'
  contact.hidden=false
  measuredWidth=contact.offsetWidth;measuredHeight=contact.offsetHeight
  placeContact(box.x+box.width*.5,box.y+box.height*.5,box.width*.5)
  if(!state.reduced)$('.contact-skin').animate([
    {clipPath:'inset(100% 0 0 0)',transform:'translateY(6px)'},
    {clipPath:'inset(0 0 0 0)',transform:'none'}
  ],{duration:280,easing:'cubic-bezier(.15,.71,.22,1)'})
  if(keyboard)$('#visit').focus({preventScroll:true})
  request()
}
$('#contactClose').onclick=()=>closeContact(true)
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#contact,.selector'))closeContact()
},true)
document.addEventListener('focusin',e=>{
  if(!e.target.closest('#contact,.selector'))closeContact()
})
document.addEventListener('keydown',e=>{
  if(contact.hidden)return
  if(e.key==='Escape'){e.preventDefault();closeContact(true);return}
  if(e.key==='Tab'&&e.target===profiles[state.channel]&&!e.shiftKey){
    e.preventDefault();$('#visit').focus()
  }
})

for(const [i,link] of profiles.entries()){
  const record=accounts.find(([name])=>name===link.getAttribute('aria-label'))
  link.classList.add('selector')
  if(record){
    link.setAttribute('aria-expanded','false')
    link.setAttribute('aria-controls','contact')
    link.setAttribute('aria-haspopup','dialog')
    link.setAttribute('role','button')
    link.onkeydown=e=>{if(e.key===' '){e.preventDefault();link.click()}}
    link.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey)return
      e.preventDefault()
      openContact(i,record,e.detail===0)
    }
  }
  link.onfocus=link.onpointerenter=()=>{
    state.selector=i
    $('#account').textContent=record?record[0]+'  /  '+record[1]+'  ↗':t('all')+'  ↗'
    request()
  }
  link.onpointerdown=()=>{state.pushed=i;request()}
  link.onblur=link.onpointerleave=()=>{
    if(state.selector===i)state.selector=-1
    request()
  }
}
for(const ev of ['pointerup','pointercancel','blur'])addEventListener(ev,()=>{state.pushed=-1;request()})
let feedback
async function copyId(id,button,field,notice=$('#message')){
  let message
  try{
    await navigator.clipboard.writeText(id)
    message=t('copied')
    button.firstChild.className='icon check'
    setTimeout(()=>button.firstChild.className='icon copy',1400)
  }catch{
    const range=document.createRange()
    range.selectNodeContents(field)
    const s=getSelection();s.removeAllRanges();s.addRange(range)
    message=t('manual')
  }
  clearTimeout(feedback)
  $('#message').textContent=''
  $('#copyNotice').textContent=''
  notice.textContent=message
  feedback=setTimeout(()=>notice.textContent='',1700)
}
$('#copyDiscord').onclick=()=>copyId($('#handle').textContent.replace(/^@/,''),$('#copyDiscord'),$('#handle'))
for(const [name,id,url] of accounts){
  const line=document.createElement('div')
  line.className='line'
  line.innerHTML='<a target="_blank" rel="noopener"><i></i><div><b></b><small></small></div><i class="icon up-right"></i></a><button><i class="icon copy"></i></button>'
  const a=line.querySelector('a'),copy=line.querySelector('button')
  a.href=url
  if(['FunPay','guns.lol'].includes(name))a.firstChild.textContent=name==='FunPay'?'FP':'G'
  else a.firstChild.className='icon '+name.toLowerCase()
  a.querySelector('b').textContent=name
  a.querySelector('small').textContent=id
  copy.dataset.copy=id
  copy.onclick=()=>copyId(id,copy,a.querySelector('small'))
  $('#directory').append(line)
}
const titles=['Erik Satie — Gymnopédie № 1','Erik Satie — Gymnopédie № 2','Erik Satie — Gymnopédie № 3','Long Note Two']
const tapes=titles.map((title,i)=>{
  const tape=document.createElement('button')
  tape.className='tape'
  tape.innerHTML='<span class="case"><b>0'+(i+1)+'</b><i></i></span>'
  tape.title=title
  tape.onclick=()=>{
    if(audio.index!==i)audio.change(i)
    else audio.toggle()
  }
  $('#tapes').append(tape)
  return tape
})
function paintAudio(){
  const playing=state.playing
  $('#sound').setAttribute('aria-pressed',playing)
  $('#sound').setAttribute('aria-label',t(playing?'on':'off'))
  paintObject()
  $('#sound span:last-child').textContent=t(playing?'on':'off')
  $('#play').setAttribute('aria-label',t(playing?'pause':'play'))
  $('#play i').className='icon '+(playing?'pause':'play')
  state.track=audio.index
  tapes.forEach((button,i)=>{
    button.hidden=i===3&&!unlocked
    button.setAttribute('aria-pressed',String(i===audio.index))
    button.setAttribute('aria-label',t('loop')+' '+(i+1)+' · '+titles[i])
  })
  const special=audio.index===3
  $('#track').textContent=state.audioError?t('error'):titles[audio.index]
  const license=special?'4.0':'3.0'
  $('#license').href='https://creativecommons.org/licenses/by/'+license+'/'
  $('#license').textContent='CC BY '+license
  $('#trackIndex').textContent=t('loop')+' 0'+(audio.index+1)+' / 0'+(unlocked?4:3)
  request()
}
function paintSettings(){
  root.classList.toggle('light',light);root.classList.toggle('reduced',state.reduced)
  $('#theme span').textContent=t(light?'dark':'light')
  $('#theme i').className='icon '+(light?'moon':'sun')
  $('#motion span').textContent=t(state.reduced?'motion':'still')
  paintObject()
  request()
}
function paintObject(){
  const o=$('#object')
  o.hidden=state.scene!==2
  o.firstChild.textContent=t(keyNames?.[state.hoverKey]||(state.playing?'pause':'play'))
  o.setAttribute('aria-label',t(state.playing?'pause':'play'))
  o.setAttribute('aria-pressed',state.playing)
}
const deck=$('#object')
const keyNames=['stop','prev','play','next','pause']
function keyAt(event){
  return state.pickKey?.(event.clientX,event.clientY)??-1
}
deck.onpointermove=e=>{
  const key=keyAt(e)
  if(key!==state.hoverKey){
    state.hoverKey=key
    deck.firstChild.textContent=t(keyNames[key]||(state.playing?'pause':'play'))
    request()
  }
}
deck.onpointerleave=()=>{state.pressed=state.hoverKey=-1;paintObject();request()}
let downKey
deck.onpointerdown=e=>{
  downKey=state.pressed=keyAt(e)
  deck.setPointerCapture(e.pointerId)
  request()
}
deck.onpointerup=deck.onpointercancel=deck.onlostpointercapture=()=>{state.pressed=-1;request()}
deck.onclick=e=>{
  const key=e.detail?(downKey??keyAt(e)):-1
  downKey=undefined
  if(key===0)audio.stop()
  else if(key===1)$('#prev').click()
  else if(key===3)$('#next').click()
  else if(key===-1||(key===2&&!state.playing)||(key===4&&state.playing))audio.toggle()
}
function paintNav(){
  paintObject()
  root.dataset.view=state.scene
  frames.forEach((f,i)=>{f.inert=i!==state.scene})
  all('nav button,.steps button').forEach(el=>{
    if(Number(el.dataset.scene)===state.scene)el.setAttribute('aria-current',el.closest('nav')?'page':'step')
    else el.removeAttribute('aria-current')
  })
  $('#scroll span').textContent=t(state.scene===2?'return':'scroll')
  $('#scroll i').className='icon '+(state.scene===2?'up':'down')
  $('#scroll').setAttribute('aria-label',$('#scroll span').textContent)
  $('#tune').inert=state.scene!==0
  request()
}
function fullState(){
  const full=!!document.fullscreenElement
  $('#full').hidden=!document.fullscreenEnabled
  $('#full i').className='icon '+(full?'min':'full')
  $('#full').setAttribute('aria-label',t(full?'exit':'full'))
}
function language(){
  root.lang=english?'en':'ru'
  $('#announce').textContent=t(['profile','projects','music'][state.scene])
  document.title=english?'daen141kk — Northern Station':'daen141kk — Северная станция'
  $('.language').setAttribute('aria-label',english?'Переключить на русский':'Switch to English')
  all('[data-i]').forEach(el=>{
    el.textContent=t(el.dataset.i)
    if(el.id==='station')el.removeAttribute('aria-label')
  })
  all('[data-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.label)))
  all('[data-copy]').forEach(el=>el.setAttribute('aria-label',t('copy')+' '+el.dataset.copy))
  $('#panelTitle').textContent=t(panel)
  fullState();paintSettings();paintNav();paintAudio();discord.render()
}
$('.language').onclick=()=>{english=!english;save('lang',english?'en':'ru');language()}
$('#theme').onclick=()=>{light=!light;save('theme',light?'light':'dark');paintSettings()}
$('#motion').onclick=()=>{state.reduced=!state.reduced;save('motion',state.reduced?'reduced':'full');paintSettings()}
$('#full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}catch{$('#full').hidden=true}
}
document.addEventListener('fullscreenchange',fullState)
$('#play').onclick=$('#sound').onclick=()=>audio.toggle()
$('#volume').oninput=e=>audio.volume=Number(e.target.value)/100
$('#prev').onclick=()=>{const n=unlocked?4:3;audio.change((audio.index+n-1)%n)}
$('#next').onclick=()=>audio.change((audio.index+1)%(unlocked?4:3))

let opening
function show(view){
  closeContact()
  if(drawer.open||busy)return
  panel=view;drawer.dataset.panel=view;$('#panelTitle').textContent=t(view)
  for(const name of ['links','presence','secret'])$('#'+name).hidden=name!==panel
  drawer.showModal()
  $('.sheet').scrollTop=0
  state.paused=true;state.freeze=false
  if(!state.reduced)opening=drawer.animate([
    {transform:'translateX(60px)',opacity:0},
    {transform:'none',opacity:1}
  ],{duration:380,easing:'cubic-bezier(.18,.77,.15,1)'})
}
async function hide(){
  if(!drawer.open||closing)return
  closing=true
  opening?.cancel()
  if(!state.reduced)await drawer.animate([{transform:'none',opacity:1},{transform:'translateX(55px)',opacity:0}],{duration:260,easing:'cubic-bezier(.5,0,.7,.25)'}).finished
  drawer.close()
  $('#message').textContent=''
  closing=false;state.paused=false;request()
}
all('[data-open]').forEach(el=>el.onclick=()=>show(el.dataset.open))
$('.close').onclick=hide
drawer.addEventListener('cancel',e=>{e.preventDefault();hide()})
drawer.onclick=e=>{if(e.target===drawer)hide()}
$('#unlock').onclick=async()=>{
  audio.change(3);await hide();go(2)
}

// Letter timing follows the distance from the left edge of the title.
function titleIn(frame){
  if(frame===frames[0])return
  if(frame===frames[1]){state.enterTitle?.();return}
  if(state.reduced)return
  const heading=frame.querySelector('h1,h2')
  const value=heading.textContent.replaceAll('\u00a0',' ')
  heading.setAttribute('aria-label',value)
  const letters=[...value].map(c=>{
    const span=document.createElement('span')
    span.className='letter';span.textContent=c===' '?'\u00a0':c
    span.setAttribute('aria-hidden','true')
    return span
  })
  heading.replaceChildren(...letters)
  const fx=letters.map((el,i)=>el.animate([
    {transform:'translateY(.17em)',clipPath:'inset(0 100% 0 -8%)',opacity:0},
    {transform:'translateY(0)',clipPath:'inset(-10% -15% -10% -8%)',opacity:1}
  ],{duration:680,delay:i*41,fill:'backwards',easing:'cubic-bezier(.2,.72,.24,1)'}))
  Promise.all(fx.map(f=>f.finished)).then(()=>{if(heading.contains(letters[0])){heading.textContent=value;if(heading.id!=='name')heading.removeAttribute('aria-label')}})
}
function inspect(active){
  state.inspect=active
  const story=$('.project p')
  story.dataset.i=active?'spring':'story'
  story.textContent=t(story.dataset.i)
  $('#inspect').setAttribute('aria-pressed',String(active))
  const label=$('#inspect span')
  label.dataset.i=active?'back':'mechanism'
  label.textContent=t(label.dataset.i)
  request()
}
$('#inspect').onclick=()=>inspect(!state.inspect)
const count=$('#elapsed span'),tick=$('#second-hand'),title=$('.project .kicker')
$('#second-marks').setAttribute('d',Array.from({length:83},(_,i)=>
  `M${i+.5} 0v${i%10===0||i===82?9:5}`).join(' '))
let lastTick=-1
state.progress=(phase,sec,hold)=>{
  const mode=hold>.66?'frozen':phase>.5?'inside':'work'
  if(title.dataset.i!==mode){title.dataset.i=mode;title.textContent=t(mode)}
  if(phase>.35&&lastTick!==Math.floor(sec)){
    lastTick=Math.floor(sec)
    count.textContent=String(lastTick).padStart(2,'0')
    tick.setAttribute('d',`M${lastTick+.5} 0v12`)
  }
  frames[1].style.setProperty('--peek',smooth(Math.max(0,Math.min(1,(phase-.28)*2.1))))
}
const smooth=v=>v*v*(3-2*v)
function go(index){
  closeContact()
  if(!state.entered||busy||drawer.open||index<0||index>2||index===state.scene)return
  release()
  inspect(false)
  busy=true
  const refocus=document.querySelector('main').contains(document.activeElement)&&document.activeElement.matches(':focus-visible')
  document.querySelector('main').inert=true
  const from=state.scene
  state.freeze=false
  const duration=state.reduced?0:Math.abs(index-from)===2?4300:Math.min(from,index)===0?3100:2250
  const start=performance.now()
  const swap=()=>{
    if(refocus||document.activeElement?.matches('[data-scene]:focus-visible')){
      const section=' [data-scene="'+index+'"]'
      const inNav=document.activeElement.closest('nav')
      $((inNav?'nav':'.steps')+section).focus({preventScroll:true})
    }
    state.scene=index;paintNav()
    $('#announce').textContent=t(['profile','projects','music'][index])

  }
  let named=false
  function move(now){
    const u=duration?Math.max(0,Math.min(1,(now-start)/duration)):1
    if(u>=.5&&state.scene===from)swap()
    const phase=u<.5?u*2:2-u*2
    const path=from+(index-from)*smooth(u)
    state.travel=Math.min(1,path)
    state.closeup=Math.max(0,path-1)
    const reveal=1-smooth(Math.min(1,phase*1.86))
    if(u>.70&&!named){titleIn(frames[index]);named=true}
    frames[state.scene].style.opacity=reveal
    $('#tune').style.opacity=1-smooth(Math.min(1,state.travel*6))
    $('#shade').style.setProperty('--alpine',state.travel)
    request()
    if(u<1)requestAnimationFrame(move)
    else{
      frames.forEach(f=>f.style.removeProperty('opacity'))
      document.querySelector('main').inert=false
      busy=false
    }
  }
  requestAnimationFrame(move)
}
all('[data-jump]').forEach(el=>el.onclick=async()=>{await hide();go(Number(el.dataset.jump))})
all('[data-scene]').forEach(el=>el.onclick=()=>go(Number(el.dataset.scene)))
$('#scroll').onclick=()=>go((state.scene+1)%3)
let wheel=0,wheelAt=0
addEventListener('wheel',e=>{
  if(drawer.open||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
  const now=performance.now()
  if(now-wheelAt>180||wheel*e.deltaY<0)wheel=0
  wheelAt=now
  if(busy){wheel=0;return}
  wheel+=e.deltaY*(e.deltaMode===1?22:1)
  if(Math.abs(wheel)>=48){go(state.scene+Math.sign(wheel));wheel=0}
},{passive:true})
let swipe
addEventListener('touchstart',e=>{
  swipe=!drawer.open&&e.touches.length===1&&!e.target.closest('input,#tune')?e.touches[0]:null
},{passive:true})
addEventListener('touchend',e=>{
  if(!swipe||e.touches.length)return
  const dy=swipe.clientY-e.changedTouches[0].clientY,dx=swipe.clientX-e.changedTouches[0].clientX
  if(Math.abs(dy)>42&&Math.abs(dy)>Math.abs(dx))go(state.scene+Math.sign(dy))
  swipe=null
},{passive:true})

// Press on the dial or numerals to suspend the escapement, snow and flags.
addEventListener('pointerdown',e=>{
  if(e.button!==0||state.scene!==1||busy||drawer.open||e.target.closest('button,a,input'))return
  state.freeze=true
})
for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,()=>state.freeze=false)
addEventListener('keydown',e=>{
  if(e.code==='Space'&&state.scene===1&&!drawer.open&&!busy&&!e.target.closest('button,a,input')){
    e.preventDefault();state.freeze=true
  }
})
addEventListener('keyup',e=>{if(e.code==='Space')state.freeze=false})
const tuner=$('#tune')
let holding=false,holdFrame=0
function hold(){
  closeContact()
  if(holding||busy||drawer.open||state.scene!==0)return
  holding=true
  const start=performance.now()
  cancelAnimationFrame(holdFrame)
  function tune(now){
    state.hold=Math.min(1,(now-start)/1350)
    tuner.style.setProperty('--held',state.hold*100+'%')
    if(state.hold<1){holdFrame=requestAnimationFrame(tune);return}
    unlocked=true;save('signal141','1');paintAudio()
    release();show('secret')
  }
  holdFrame=requestAnimationFrame(tune)
}
function release(){
  if(!holding)return
  holding=false;cancelAnimationFrame(holdFrame)
  tuner.style.removeProperty('--held')
  const start=performance.now(),amount=state.hold
  function decay(now){
    state.hold=amount*(1-smooth(Math.min(1,(now-start)/500)))
    if(state.hold>0)holdFrame=requestAnimationFrame(decay)
  }
  holdFrame=requestAnimationFrame(decay)
}
tuner.onpointerdown=e=>{
  if(e.button!==0)return
  tuner.setPointerCapture(e.pointerId);hold()
}
tuner.onlostpointercapture=tuner.onpointercancel=tuner.onpointerup=release
tuner.oncontextmenu=e=>e.preventDefault()
tuner.onclick=e=>{
  if(e.detail===0&&!holding&&!drawer.open){unlocked=true;save('signal141','1');paintAudio();show('secret')}
  else if(!drawer.open&&!state.reduced)tuner.querySelector('.target').animate([{transform:'scale(.84)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:440})
}
addEventListener('blur',release)
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&state.inspect&&!drawer.open){inspect(false);return}
  if(!state.entered||drawer.open||e.target.matches('input')||e.ctrlKey||e.altKey||e.metaKey)return
  const keys={ArrowUp:state.scene-1,ArrowLeft:state.scene-1,PageUp:state.scene-1,ArrowDown:state.scene+1,ArrowRight:state.scene+1,PageDown:state.scene+1,Home:0,End:2}
  if(Object.hasOwn(keys,e.key)){e.preventDefault();go(keys[e.key])}
  if(e.code==='Space'&&(e.target===tuner||e.target===document.body)&&state.scene===0){
    e.preventDefault();if(!e.repeat)hold()
  }
})
addEventListener('keyup',e=>{if(e.code==='Space')release()})
language()
const entry=$('#entry'),enter=$('#entry-start'),indicator=$('#entry-loading')
const siteControls=all('header,main,footer,.steps,#tune')
siteControls.forEach(control=>{control.inert=true})
enter.textContent=english?'Press to continue':enter.textContent
indicator.setAttribute('aria-label',english?'Loading':'Загрузка')
const fonts=Promise.all(['unbounded','onest','ibm-plex-mono'].map(family=>
  document.fonts.load(`400 16px ${family}`,'ABC АБВ 17:83')
))
Promise.allSettled([fonts, request.warm?.(), audio.preload()]).then(()=>{
  indicator.hidden=true
  enter.hidden=false
  enter.focus({preventScroll:true})
})
enter.onclick=()=>{
  state.entered=true
  audio.start()
  siteControls.forEach(control=>{control.inert=false})
  if(enter.matches(':focus-visible'))$('header .home').focus({preventScroll:true})
  else enter.blur()
  entry.classList.add('is-leaving')
  setTimeout(()=>entry.remove(),state.reduced?0:340)
  titleIn(frames[0])
  request()
}
