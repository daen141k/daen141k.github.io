// Adapted from daen141k/17-83, src/labels.ts. Keep the same glyph paths and 59-line distortion.
import {MathUtils} from './assets/three.js'
const s=MathUtils.smoothstep
const shapes = [
  'M0 24L39 0H63V110H35V32L0 52Z',
  'M0 0H103V21L51 110H18L70 26H0Z',
  'M0 23H22V45H0ZM0 69H22V91H0Z',
  'M31 0H75Q104 0 104 27Q104 45 90 53Q107 60 107 81Q107 110 75 110H31Q0 110 0 81Q0 60 17 53Q3 45 3 27Q3 0 31 0M41 21Q30 21 30 32Q30 43 41 43H66Q77 43 77 32Q77 21 66 21ZM41 64Q28 64 28 76Q28 88 41 88H66Q79 88 79 76Q79 64 66 64Z',
  'M0 34Q0 0 37 0H70Q104 0 104 28Q104 46 89 53Q106 59 106 79Q106 110 70 110H34Q0 110 0 75H28Q29 88 44 88H64Q78 88 78 76Q78 64 63 64H38V43H63Q76 43 76 32Q76 22 63 22H42Q29 22 28 34Z',
].map((d) => new Path2D(d))

export function clockTitle(element,state){
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  canvas.width=1550;canvas.height=420
  element.setAttribute('aria-label','17:83')
  element.replaceChildren(canvas)
  const g=canvas.getContext('2d')
  const title = document.createElement('canvas')
  const c = title.getContext('2d')
  title.width = 1368
  title.height = 354

    let painted = false
  function wordmark(x, y, width, amount, t, hold) {
    if (amount !== 1 || !painted) {
      c.clearRect(0, 0, title.width, title.height)
      c.fillStyle = '#f9fbff'
      for (let i = 0; i < 5; i++) {
        const progress = s(amount, i * 0.062, 0.752 + i * 0.062)
        const dy = (1 - progress) * (i % 2 ? -1 : 1) * 107
        c.setTransform(3, 0, 0, 3, 3 * [6, 79, 190, 225, 341][i], 12 + dy * 3)
        c.globalAlpha = progress
        c.fill(shapes[i], 'evenodd')
      }
      c.resetTransform()
      painted = amount === 1
    }
    g.save()
    const h = (width * 354) / 1368
    const slice = (1 - amount) * 0.26 + hold * 0.029
    g.shadowBlur = 15
    g.shadowColor = '#dfefff58'
    if (slice < 0.001) g.drawImage(title, x, y, width, h)
    else {
      g.shadowBlur = 0
      for (let i = 0; i < 59; i++) {
        const dx = slice * width * Math.sin(i * 81.3 + t * 4) * (0.16 + 0.84 * (i % 9 === 1 ? 1 : 0.13))
        g.drawImage(title, 0, i * 6, 1368, 6, x + dx, y + (i * h) / 59, width, h / 59 + 0.29)
      }
    }
    g.restore()
  }

  let start=0,stable=false
  state.enterTitle=()=>{start=performance.now();stable=false}
  return (now,t,hold)=>{
    const amount=state.reduced?1:s((now-start)/930,0,1)
    if(stable&&amount===1&&!hold)return
    g.clearRect(0,0,1550,420)
    wordmark(91,33,1368,amount,t,hold)
    stable=amount===1&&!hold
  }
}
