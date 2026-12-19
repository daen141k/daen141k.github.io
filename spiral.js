import * as T from './assets/three.js'

// At macro scale the last turn of the balance spring becomes the leader
// of the first engraved mark. The scroll position sets the pitch and dolly.
export function makeSpiral(renderer,u){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(59,1,.002,75)
  const vars={viewport:{value:new T.Vector2()},t:u.t,beat:u.sound,cursor:u.mouse,openness:{value:0},ink:{value:0},alpha:{value:0},spin:{value:0}}
  // A circular travelling mask keeps the real spring and the print
  // separated even when the visitor stops on a single frame.
  const gate=`
    uniform vec2 viewport;
    float aperture(float f,float ink){
      vec2 pt=(gl_FragCoord.xy-.5*viewport)/length(viewport);
      float d=length(pt);
      float r=mix(-.068,.568,ink>.5?1.-f:f);
      float cover=1.-smoothstep(r-.066,r+.066,d);
      return ink>.5?1.-cover:cover;
    }
  `
  const dark=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:vars,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}`,
    fragmentShader:`${gate}varying vec2 v;uniform float alpha,ink,t;
    void main(){
      float r=distance(v,vec2(.52,.52));
      vec3 c=mix(vec3(.061,.028,.058),vec3(.112,.034,.02),ink);
      float d=distance(v,vec2(.49,.53));
      c+=mix(vec3(.96,.329,.117),vec3(.89,.22,.031),ink)*exp(-d*19.);
      c*=1.-smoothstep(.16,.85,r);
      gl_FragColor=vec4(c,aperture(alpha,ink));
    }`
  }))
  dark.frustumCulled=false;dark.renderOrder=-1;scene.add(dark)
  // Two rolled edges and a flat oxidised web, sampled around a single
  // continuous helical path. Keep the last coil visible through the hub.
  const geometry=new T.PlaneGeometry(1,1,1840,8)
  const coil=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:vars,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
    varying vec2 st;
    varying vec3 local;
    uniform float t,spin,openness,beat;
    void main(){
      st=uv;
      float i=uv.x*22.;
      float a=i*6.2831853+spin;
      float depth=uv.x*17.;
      float bend=sin(i*.331+spin*.32);
      float edge=abs(uv.y-.5)*2.;
      float radius=mix(1.71-uv.x*1.57,.96+.137*bend+.035*sin(4.*a+i*.45),openness);
      radius+=.018*edge*edge*edge*edge+.031*beat*sin(i*.88+.79*t);
      float z=-(depth+(.5-uv.y)*.676)*openness-depth*.019;
      vec2 curve=openness*vec2(.33*sin(depth*.86),.25*cos(depth*1.05));
      vec3 p=vec3(radius*vec2(cos(a),sin(a))+curve,z);
      local=(modelViewMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*vec4(local,1.);
    }`,
    fragmentShader:`${gate}
    varying vec2 st;varying vec3 local;
    uniform float alpha,t,beat,ink,spin;
    void main(){
      vec3 n=normalize(cross(dFdx(local),dFdy(local)));
      vec3 eye=normalize(-local);
      vec3 r=reflect(-eye,n);
      float edge=abs(st.y-.5)*2.;
      float a=atan(r.y,r.x);
      float light=.25+.75*pow(abs(sin(a*1.5+st.x*15.+spin*.25)),7.);
      float stripe=exp(-abs(r.z+.31*sin(a*3.+spin))*9.);
      float scratch=fract(sin(dot(floor(st*vec2(4400.,740.)),vec2(65.826,37.13)))*32165.);
      float line=exp(-abs(st.y-.14)*98.)+.34*exp(-abs(st.y-.18)*166.);
      float marks=smoothstep(.86,.95,fract(st.x*83.*22.))*(1.-smoothstep(.075,.142,abs(st.y-.32)));
      float fleck=pow(max(0.,cos(st.x*46.-t*1.9+spin)),9.);
      vec3 color=mix(vec3(.127,.061,.068),vec3(.111,.046,.039),ink)*(.44+.66*light+.19*scratch);
      vec3 silver=mix(vec3(.98,.79,.63),vec3(.997,.57,.278),ink);
      color+=silver*(.4*stripe+light*.23+marks*.38)*(.72+.39*scratch);
      color+=silver*pow(edge,13.)*(.46+light*.87+beat*.31);
      color+=vec3(.99,.156,.033)*(.13+.77*fleck+.39*beat)*(line+pow(edge,5.)*.46);
      color*=.98-.77*smoothstep(1.,11.,-local.z);
      gl_FragColor=vec4(color,aperture(alpha,ink));
    }`
  }))
  coil.frustumCulled=false;scene.add(coil)
  const s=T.MathUtils.smoothstep
  return function render(x,w,h,still){
    const show=s(x,.646,.704)*(1-s(x,.789,.852))
    if(show<.001||still)return
    const f=s(x,.657,.847)
    const open=vars.openness.value=s(x,.669,.738)*(1-s(x,.758,.847))
    renderer.getDrawingBufferSize(vars.viewport.value)
    vars.alpha.value=show
    vars.spin.value=f*4.9+u.t.value*.112
    vars.ink.value=s(x,.715,.793)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const z=2.82-open*(3.+8.7*f)
    const dx=u.mouse.value.x-.5,dy=u.mouse.value.y-.5
    camera.position.set(.13*dx+.15*Math.sin(6.7*f),-.1*dy-.14*Math.sin(6.2*f),z)
    camera.lookAt(.32*Math.sin((3.-z)*.86)*open,.25*Math.cos((3.-z)*1.05)*open,z-3.)
    camera.rotateZ(-.32*Math.sin(f*6.28))
    const clear=renderer.autoClear
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=clear
  }
}
