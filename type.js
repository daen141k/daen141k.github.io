import * as T from './assets/three.js'
import {outlines} from './outlines.js?v=31'

// One set of actual bevelled outlines. The HTML heading stays in the flow
// for text layout, screen readers and browsers without a WebGL context.
export function makeWordmark(scene,uniforms){
  const paths=[]
  for(const contours of outlines){
    const path=new T.ShapePath()
    for(const [op,...coordinates] of contours){
      if(op==='Z')path.currentPath.closePath()
      else path[{M:'moveTo',L:'lineTo',Q:'quadraticCurveTo',C:'bezierCurveTo'}[op]](...coordinates)
    }
    paths.push(...path.toShapes(false))
  }
  const geo=new T.ExtrudeGeometry(paths,{
    depth:7.8,curveSegments:12,bevelSegments:3,bevelSize:.74,bevelThickness:.92
  })
  geo.center()
  geo.computeBoundingBox()
  const size=geo.boundingBox.getSize(new T.Vector3())
  const opacity={value:1},paper={value:0}
  const ink=new T.ShaderMaterial({
    uniforms:{mouse:uniforms.mouse,t:uniforms.t,opacity,paper,span:{value:size}},
    transparent:true,
    vertexShader:`
      uniform float opacity;
      varying vec3 normalView,point;
      void main(){
        float angle=(1.-opacity)*1.44;
        mat2 lean=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec3 n=normal;
        n.yz=lean*n.yz;
        point=position;
        point.yz=lean*point.yz;
        point.y+=18.*(1.-opacity);
        normalView=normalMatrix*n;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }
    `,
    fragmentShader:`
      uniform vec2 mouse;
      uniform float t,opacity,paper;
      uniform vec3 span;
      varying vec3 normalView,point;
      void main(){
        vec3 n=normalize(normalView);
        float side=1.-smoothstep(.19,.995,n.z);
        vec3 sun=normalize(vec3(.91,.42,.18));
        float highlight=pow(max(0.,dot(n,sun)),6.);
        float sweep=exp(-abs(point.x*.003+.25+point.y*.002-mouse.x*1.35+.19*sin(t*.4))*8.);
        vec3 face=mix(vec3(.077,.059,.093),vec3(.143,.104,.116),smoothstep(-52.,76.,point.y));
        face+=vec3(.032,.016,.009)*sweep;
        face=mix(face,vec3(1.,.959,.901),paper);
        vec3 edge=vec3(.145,.076,.083)+vec3(.52,.256,.089)*highlight*(.48+.55*sweep);
        float falloff=smoothstep(.04,.79,opacity);
        float flash=exp(-abs(point.x/span.x+.75-1.6*opacity)*11.);
        vec3 glint=vec3(.39,.159,.079)*flash*(.5+.5*side);
        gl_FragColor=vec4(mix(face,edge,side)+glint,falloff);
      }`
  })
  const logo=new T.Mesh(geo,ink)
  logo.renderOrder=5
  scene.add(logo)
  const name=document.getElementById('name')
  function place(){
    const w=document.body.clientWidth,h=document.body.clientHeight
    const portrait=w<=h
    const rect=name.getBoundingClientRect()
    const focal=portrait?Math.max(1.42,.64*h/w):Math.max(1,1.41*h/w)
    const span=.688655*focal
    const depth=portrait?7.4:17.2
    const px=rect.x+rect.width*.5,py=rect.y+rect.height*.5
    const yaw=.48,pitch=Math.atan2(3.72,21.45)
    logo.rotation.set(pitch,yaw,0,'YXZ')
    logo.position.set((px-w*(portrait?.5:.762))*span/h*depth,
      (h*(portrait?.353:.438)-py)*span/h*depth,-depth)
    logo.position.applyQuaternion(logo.quaternion)
    logo.position.x+=Math.sin(yaw)*21.45
    logo.position.y+=2
    logo.position.z+=Math.cos(yaw)*21.45
    const scale=span*depth/h
    logo.scale.set(rect.width*scale/size.x,rect.height*.747*scale/size.y,scale*rect.height/105)
    paper.value=portrait?1:0
  }
  new ResizeObserver(place).observe(name)
  return {place,mesh:logo,update(route){
    const mobile=paper.value===1
    opacity.value=1-T.MathUtils.smoothstep(route,mobile?.005:.009,mobile?.039:.048)
    logo.visible=opacity.value>.001
  }}
}
