import * as T from './assets/three.js'

// The same surface follows the last pass out of its sleeve and into the studio.
// Its coordinates are CSS pixels, in the plane of the cards' focal point.
export function createField(renderer){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000)
  camera.position.z=3000
  const uniforms={
    seconds:{value:0},attractor:{value:new T.Vector3()},strength:{value:0},
    blend:{value:0},paper:{value:0},sheen:{value:0},groundSpot:{value:new T.Vector3()}
  }
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 uv0;
      void main(){uv0=position.xy;gl_Position=vec4(uv0,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 uv0;
      uniform vec3 groundSpot;
      uniform float paper;
      uniform mat4 projectionMatrix;
      void main(){
        vec2 st=(uv0-groundSpot.xy)*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)/groundSpot.z;
        float ambient=.94-.048*dot(uv0,uv0);
        float shadow=exp(-dot(st*vec2(.88,3.8),st*vec2(.88,3.8)));
        float core=exp(-dot(st*vec2(1.7,7.),st*vec2(1.7,7.)));
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
        gl_FragColor=vec4(vec3(ambient-.19*shadow-.22*core+.012*grain),paper);
      }`
  }))
  backdrop.frustumCulled=false
  const fluid=new T.Mesh(new T.IcosahedronGeometry(1,85),new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform float seconds,blend,sheen,strength;
      uniform vec3 attractor;
      varying vec3 normalV,point;
      // Standing waves meet at staggered crests along the field lines.
      float radius(vec3 n){
        float t=seconds*.48;
        vec3 q=n.zxy*1.35;
        float wave=sin(q.x*3.+t)*cos(q.y*3.2-t)*sin(q.z*2.7+t*.7);
        float a=dot(n,attractor);
        vec2 p=vec2(dot(n,vec3(.8,.6,0.)),dot(n,vec3(-.48,.64,.6)))*13.5;
        p+=vec2(.49*sin(t),.7*cos(t));
        float lattice=(cos(p.x)+2.*cos(.5*p.x)*cos(.866025*p.y))/3.;
        float peak=pow(max(0.,.5+.5*lattice),4.);
        float pull=smoothstep(.15,.98,a);
        float rise=(.08+.14*strength+.025*sheen)*pull;
        return 1.+(.016+.032*blend)*wave+blend*(rise*(peak*1.72-.16)+.07*strength*pull);
      }
      void main(){
        vec3 n=normalize(position);
        vec3 a=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0)));
        vec3 b=cross(n,a);
        float h=radius(n);
        float da=radius(normalize(n+.002*a))-radius(normalize(n-.002*a));
        float db=radius(normalize(n+.002*b))-radius(normalize(n-.002*b));
        normalV=normalize(n-(a*da+b*db)/(.004*h));
        point=n*h;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 normalV,point;
      uniform float seconds,blend;
      float strip(float v,float width){
        float feather=.022+min(.14,fwidth(v));
        return 1.-smoothstep(width-feather,width+feather,abs(v));
      }
      void main(){
        vec3 n=normalize(normalV);
        vec3 r=reflect(normalize(vec3(.12*point.xy,-1.)),n);
        float pitch=.12*sin(.35*seconds);
        float c=cos(pitch),s=sin(pitch);
        r.xy=mat2(c,s,-s,c)*r.xy;
        float rim=pow(1.-clamp(n.z,0.,1.),3.);
        float horizon=r.y+.12*r.x-.13*r.z;
        float band=smoothstep(-.095,-.052,horizon);
        float ground=.33+.52*pow(max(0.,-r.y),2.);
        ground*=1.-.56*smoothstep(.26,.39,-r.x+.33*r.z);
        float ceiling=.065+.67*pow(max(0.,r.y),1.55);
        float light=mix(ground,ceiling,band);
        light+=.17*(1.-abs(r.z))+.045*r.x;
        float window=strip(r.y-.61+.2*r.x,.099)*smoothstep(-.08,.04,r.z);
        float panel=strip(r.x+.75,.115)*smoothstep(-.05,.05,r.y)*smoothstep(-.38,-.2,r.z);
        float side=strip(r.x-.81,.044)*smoothstep(-.33,.16,r.y)*smoothstep(-.05,.04,r.z);
        light=mix(light,1.,max(max(window,panel),side));
        light=mix(light,.09+.4*(1.-blend),rim);
        light+=.21*strip(r.z+.92,.018);
        float grit=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
        gl_FragColor=vec4(vec3(light+.016*grit),1.);
      }`
  }))
  // The displacement extends past the sphere's original bounding box.
  fluid.frustumCulled=false
  scene.add(fluid)
  const smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp
  const target=new T.Vector3(),pointer=new T.Vector3()
  function prepare(w,h,state,source,time,dt,mx,my,active){
    const small=w<=h
    const blend=smooth(state.unseal,.1,.79)
    const paper=smooth(state.unseal,.21,.83)
    const radius=small?Math.min(.139*h,.258*w):Math.min(.216*h,.165*w)
    const cx=small?0:.18*w,cy=(small?.211:.036)*h
    const size=mix(source?.z??radius,radius,blend)
    const px=mix(source?.x??cx,cx,blend)
    const py=mix(source?.y??cy,cy,blend)+size*.021*Math.sin(time*1.1)*blend
    fluid.position.set(px,py,0)
    fluid.scale.setScalar(size)
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
    camera.updateProjectionMatrix()
    uniforms.seconds.value=time
    uniforms.sheen.value=state.reduced?0:state.levels[3]
    uniforms.blend.value=blend
    uniforms.paper.value=paper
    const dx=((mx-.5)*w-px)/size,dy=((.5-my)*h-py)/size
    const power=active&&!state.reduced?1-smooth(Math.hypot(dx,dy),.7,1.8):0
    const ease=state.reduced?1:1-Math.exp(-dt*6)
    uniforms.strength.value=mix(uniforms.strength.value,power,ease)
    target.set(.81+.09*Math.sin(time*.49),.42,.39)
    if(power)target.lerp(pointer.set(dx,dy,.55).normalize(),power)
    uniforms.attractor.value.lerp(target,ease)
    uniforms.groundSpot.value.set(2*px/w,2*(cy-radius*1.39)/h,2*radius/h)
    if(paper>0){
      renderer.autoClear=paper===1
      renderer.render(backdrop,camera)
      renderer.autoClear=true
    }
  }
  function draw(){
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=true
  }
  return {prepare,draw}
}
