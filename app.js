import {bindJourney} from './journey.js?v=30'
import {createScene} from './scene.js?v=30'
import {createAudio} from './audio.js?v=30'
import {connectDiscord} from './discord.js?v=30'

const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)]
const root=document.documentElement, drawer=$('#drawer'), frames=all('.frame')
const get=k=>{try{return localStorage.getItem(k)}catch{return null}}
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
const words={
  volume:['Громкость','Volume'],channel:['Профиль','Profile'],ask:['Анонимный вопрос','Ask anonymously'],
  path:['Прокрутка','Scroll position'],
  profile:['Профиль','Profile'],projects:['17:83','17:83'],social:['Соцсети','Socials'],
  navigation:['Разделы','Sections'],menu:['Меню','Menu'],all:['Все ссылки','All links'],
  mechanism:['Механизм','Movement'],back:['Циферблат','Dial'],
  hold:['Зажми, чтобы остановить','Hold to stop time'],
  launch:['Открыть проект','Open project'],
  now:['Активность','Activity'],prev:['Предыдущий профиль','Previous profile'],next:['Следующий профиль','Next profile'],
  error:['Запись недоступна','Track unavailable'],
  scroll:['Листать','Scroll'],return:['К началу','Back to start'],
  off:['Включить звук','Play'],on:['Пауза','Pause'],full:['На весь экран','Full screen'],
  exit:['Выйти из полноэкранного режима','Exit full screen'],close:['Закрыть','Close'],
  visit:['Открыть профиль','Open profile'],links:['Все ссылки','All links'],presence:['Discord','Discord'],
  openDiscord:['Открыть Discord','Open Discord'],
  copy:['Скопировать','Copy'],copied:['Скопировано','Copied'],manual:['Выделите и скопируйте','Select and copy'],
  light:['Светлая тема','Light theme'],dark:['Тёмная тема','Dark theme'],
  still:['Меньше движения','Reduce motion'],motion:['Включить движение','Enable motion'],
  online:['В сети','Online'],idle:['Отошёл','Idle'],dnd:['Не беспокоить','Do not disturb'],offline:['Не в сети','Offline'],
  unavailable:['Статус недоступен','Status unavailable'],loading:['Получаю статус…','Checking status…'],
  empty:['Сейчас нет активностей','No current activity'],playing:['Играет','Playing'],streaming:['Стримит','Streaming'],
  listening:['Слушает','Listening'],watching:['Смотрит','Watching'],competing:['Соревнуется','Competing'],
  activity:['Активность','Activity']
}
let english=(get('lang')||navigator.language).toLowerCase().startsWith('en')
const t=k=>words[k]?.[Number(english)]??k
const state={position:0,route:0,passage:0,unseal:0,aperture:0,freeze:false,travel:0,slide:0,scene:0,inspect:false,paused:false,playing:false,entered:false,
  reduced:get('motion')?get('motion')==='reduced':matchMedia('(prefers-reduced-motion: reduce)').matches}
let light=get('theme')==='light'
let panel='links',closing=false
const accounts=[
  ['Telegram','@daen141kk','https://t.me/daen141kk'],
  ['GitHub','daen141k','https://github.com/daen141k'],
  ['Steam','daen141kk','https://steamcommunity.com/id/daen141kk'],
  ['Discord','daen141kk','https://discord.com/users/925441374000660490'],
  ['Lostik','daen141kk','https://lostik.net/u/daen141kk'],
  ['FunPay','8174060','https://funpay.com/users/8174060/'],
  ['guns.lol','daen141kk','https://guns.lol/daen141kk'],
]
const projectLink=$('.launch').href
const passes=[...accounts,['17:83','daen141kk',projectLink]].map(([name,handle,url])=>{
  const link=document.createElement('a')
  link.className='social-pass'
  if(url===projectLink)link.dataset.dial=''
  link.href=url
  link.target='_blank'
  link.rel='noopener'
  link.draggable=false
  link.setAttribute('aria-label',name+' · '+handle)
  link.innerHTML='<b></b><small></small><i class="icon up-right"></i>'
  link.firstChild.textContent=name
  link.children[1].textContent=handle
  $('#passes').append(link)
  return link
})
const request=createScene(state,passes)
const audio=createAudio(state,paintAudio)
const discord=connectDiscord(t)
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
function placeContact(){
  if(contact.hidden)return
  const box=profiles[state.channel].getBoundingClientRect()
  const width=contact.offsetWidth,height=contact.offsetHeight
  const middle=box.left+box.width*.5
  const left=Math.max(14,Math.min(innerWidth-width-14,middle-width*.5))
  const below=box.bottom+height+13<innerHeight-12
  const top=below?box.bottom+8:Math.max(9,box.top-height-12)
  contact.classList.toggle('below',below)
  contact.style.transform='translate3d('+Math.round(left)+'px,'+Math.round(top)+'px,0)'
  contact.style.setProperty('--pin',Math.max(20,Math.min(middle-left,width-20))+'px')
}
new ResizeObserver(placeContact).observe(contact)
addEventListener('resize',placeContact)
function openContact(i,[name,id,url],keyboard){
  if(drawer.open)return
  const repeated=state.channel===i
  closeContact()
  if(repeated)return
  state.channel=i
  const link=profiles[i]
  link.setAttribute('aria-expanded','true')
  $('#serviceIcon').className='icon '+name.toLowerCase()
  $('#contactTitle').textContent=name
  $('#contactId').textContent=id
  $('#visit').href=url
  $('#copyContact').onclick=()=>copyId(id,$('#copyContact'),$('#contactId'),$('#copyNotice'))
  $('#copyNotice').textContent=''
  $('#copyContact i').className='icon copy'
  $('#contactActivity').hidden=name!=='Discord'
  contact.hidden=false
  placeContact()
  if(!state.reduced)$('.contact-skin').animate([
    {clipPath:contact.classList.contains('below')?'inset(0 0 100% 0)':'inset(100% 0 0 0)'},
    {clipPath:'inset(0 0 0 0)'}
  ],{duration:245,easing:'cubic-bezier(.15,.71,.22,1)'})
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
}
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
  if(['FunPay','guns.lol','Lostik'].includes(name))a.firstChild.textContent=({FunPay:'FP','guns.lol':'G',Lostik:'L'})[name]
  else a.firstChild.className='icon '+name.toLowerCase()
  a.querySelector('b').textContent=name
  a.querySelector('small').textContent=id
  copy.dataset.copy=id
  copy.onclick=()=>copyId(id,copy,a.querySelector('small'))
  $('#directory').append(line)
}
function paintAudio(){
  const playing=state.playing
  $('#sound').setAttribute('aria-pressed',playing)
  const label=state.audioError?t('error'):t(playing?'on':'off')+' · psiblades'
  $('#sound').setAttribute('aria-label',label)
  $('#sound').title=label
  $('#sound i').className='icon '+(playing?'pause':'play')
  $('#sound > span:last-child').textContent=label
  request()
}
function paintSettings(){
  root.classList.toggle('light',light);root.classList.toggle('reduced',state.reduced)
  $('#theme span').textContent=t(light?'dark':'light')
  $('#theme i').className='icon '+(light?'moon':'sun')
  $('#motion span').textContent=t(state.reduced?'motion':'still')
  request()
}
function paintNav(){
  root.dataset.view=state.scene
  frames.forEach((f,i)=>{f.inert=i!==state.scene||f.style.opacity==='0'})
  all('nav button, .mobile-links button').forEach(el=>{
    if(Number(el.dataset.scene??el.dataset.jump)===state.scene)el.setAttribute('aria-current','page')
    else el.removeAttribute('aria-current')
  })
  $('#scroll span').textContent=t(state.position>=state.end-.002?'return':'scroll')
  $('#scroll i').className='icon '+(state.position>=state.end-.002?'up':'down')
  $('#scroll').setAttribute('aria-label',$('#scroll span').textContent)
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
  $('#announce').textContent=t(['profile','social','projects'][state.scene])
  document.title='daen141kk'
  $('.language').setAttribute('aria-label',english?'Переключить на русский':'Switch to English')
  all('[data-i]').forEach(el=>{
    el.textContent=t(el.dataset.i)
  })
  all('[data-label]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.label)))
  all('[data-copy]').forEach(el=>el.setAttribute('aria-label',t('copy')+' '+el.dataset.copy))
  $('#panelTitle').textContent=t(panel)
  fullState();paintSettings();paintNav();paintAudio();discord.render()
}
$('.language').onclick=()=>{english=!english;save('lang',english?'en':'ru');language()}
$('#theme').onclick=()=>{light=!light;save('theme',light?'light':'dark');paintSettings()}
$('#motion').onclick=()=>{state.reduced=!state.reduced;save('motion',state.reduced?'reduced':'full');paintSettings();if(state.reduced)hide().then(()=>state.alignSection())}
$('#full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}catch{$('#full').hidden=true}
}
document.addEventListener('fullscreenchange',fullState)
$('#sound').onclick=()=>audio.toggle()
function volumePanel(open){
  $('#mixer').classList.toggle('open',open)
  $('#show-volume').setAttribute('aria-expanded',String(open))
}
$('#show-volume').onclick=()=>volumePanel(!$('#mixer').classList.contains('open'))
addEventListener('pointerdown',e=>{if(!e.target.closest('#mixer'))volumePanel(false)})
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#mixer').classList.contains('open')){
    volumePanel(false);$('#show-volume').focus();e.stopImmediatePropagation()
  }
})

let opening
function show(view){
  closeContact()
  if(drawer.open)return
  panel=view;drawer.dataset.panel=view;$('#panelTitle').textContent=t(view)
  for(const name of ['links','presence'])$('#'+name).hidden=name!==panel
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
$('#drawer button.close').onclick=hide
drawer.addEventListener('cancel',e=>{e.preventDefault();hide()})
drawer.onclick=e=>{if(e.target===drawer)hide()}
function inspect(active){
  state.inspect=active
  $('#inspect').setAttribute('aria-pressed',String(active))
  const label=$('#inspect span')
  label.dataset.i=active?'back':'mechanism'
  label.textContent=t(label.dataset.i)
  request()
}
const count=$('#elapsed span'),tick=$('#second-hand')
$('#second-marks').setAttribute('d',Array.from({length:83},(_,i)=>
  `M${i+.5} 0v${i%10===0||i===82?9:5}`).join(' '))
let lastTick=-1
state.progress=(sec,hold)=>{
  frames[2].classList.toggle('held',hold>.2)
  if(lastTick!==Math.floor(sec)){
    lastTick=Math.floor(sec)
    count.textContent=String(lastTick).padStart(2,'0')
    tick.setAttribute('d',`M${lastTick+.5} 0v12`)
  }
}
const go=bindJourney({state,frames,root,request,t,paintNav,inspect,hide,closeContact,drawer,passes,$,all})
// Press on the dial or numerals to suspend the escapement and the wind.
addEventListener('pointerdown',e=>{
  if(e.button!==0||state.route<.38||state.route>.635||drawer.open||e.target.closest('button,a,input,#mixer'))return
  state.freeze=true
})
for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,()=>state.freeze=false)
addEventListener('keydown',e=>{
  if(e.code==='Space'&&state.scene===2&&!drawer.open&&!e.target.closest('button,a,input')){
    e.preventDefault();state.freeze=true
  }
})
addEventListener('keyup',e=>{if(e.code==='Space')state.freeze=false})
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&state.inspect&&!drawer.open){go(2);return}
  if(!state.entered||drawer.open||e.target.matches('input')||e.ctrlKey||e.altKey||e.metaKey)return
  if(state.scene===1&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','PageDown','PageUp'].includes(e.key)){
    e.preventDefault()
    state.nextPass(['ArrowRight','ArrowDown','PageDown'].includes(e.key)?1:-1)
    return
  }
  const keys={ArrowUp:state.scene-1,ArrowLeft:state.scene-1,PageUp:state.scene-1,ArrowDown:state.scene+1,ArrowRight:state.scene+1,PageDown:state.scene+1,Home:0,End:2}
  if(Object.hasOwn(keys,e.key)){e.preventDefault();if(e.key==='End')state.goEnd();else state.step(keys[e.key]-state.scene)}
  if(e.code==='Space'&&state.scene===1&&e.target===document.body){
    e.preventDefault()
    if(!e.repeat)audio.toggle()
  }
})
language()
const entry=$('#entry'),enter=$('#entry-start'),indicator=$('#entry-loading')
const siteControls=all('header,main,footer,#route,#mixer')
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
enter.onclick=event=>{
  state.entered=true
  audio.start()
  siteControls.forEach(control=>{control.inert=false})
  if(event.detail===0)$('header .home').focus({preventScroll:true})
  else enter.blur()
  entry.classList.add('is-leaving')
  setTimeout(()=>entry.remove(),state.reduced?0:500)
  request()
}
