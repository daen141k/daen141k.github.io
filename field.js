import * as T from './assets/three.js'

// Opening shot of daen141k/pole (field/optics.frag, scene.ts and main.ts).
// Only the suspended magnet and its dry receiver are needed on the BIO.
const pearl=`
uniform float radius,heightAboveFloor,time,visibility;
uniform mat3 basis;
varying vec2 disc;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p);
  vec2 f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}

// Photographic light tent. Rectangular banks and two black flags, in world space.
float panel(vec3 r,vec3 aim,vec2 size,float blur){
  vec3 axis=normalize(aim);
  vec3 x=normalize(cross(axis,vec3(0,1,0)));
  vec3 y=cross(x,axis);
  vec2 p=abs(vec2(dot(x,r),dot(y,r)))/max(.001,dot(axis,r));
  vec2 q=p-size;
  return 1.-smoothstep(-blur,blur,length(max(q,0.))+min(max(q.x,q.y),0.));
}
float onFilm(float light){
  float v=max(0.,light);
  float c=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14);
  return .027+.96*pow(sat(c),.5);
}


void main(){
  // Project a true circular silhouette. Reconstruct the normals of the
  // perspective sphere without stretching the image at the screen edges.
  float d=length(disc);
  float aa=max(fwidth(d),.0001);
  float coverage=1.-smoothstep(1.-aa*.55,1.+aa*.55,d);
  if(coverage<=0.)discard;
  float k=radius/9.83;
  vec3 ray=normalize(vec3(disc*k,-sqrt(1.-k*k)));
  float chord=sqrt(max(0.,(1.-d*d)*(1.-k*k)/(1.-k*k+d*d*k*k)));
  vec3 N=normalize(basis*vec3(ray.xy*(-ray.z/k-chord),k*d*d/(1.-k*k+d*d*k*k)-ray.z*chord));
  vec3 V=basis*(-ray);
  vec3 R=reflect(-V,N);
  vec3 p=N*radius+vec3(0.,heightAboveFloor,0.);
  float fres=pow(1.-sat(dot(V,N)),4.);
  vec2 metal=vec2(atan(N.z,N.x),asin(clamp(N.y,-1.,1.)));
  metal.y+=.018*sin(metal.x*4.+time*.31);
  float spun=.59*noise(metal*vec2(18.,720.))+.41*noise(metal*vec2(74.,313.))-.5;
  float n=hash(floor(metal*760.))-.5;
  R=normalize(R+vec3(n*.005,spun*.043,n*.006));
  // A black card below the key and a long white bounce card describe the
  // curvature of the steel even before the first reflection in the liquid.
  float horizonLine=smoothstep(-.088,-.005,R.y);
  vec2 landing=p.xz+R.xz*(p.y/max(.018,-R.y));
  float shadow=exp(-dot(landing,landing)/sq(radius*1.12));
  float floorLight=1.42+.4*R.x-1.22*shadow;
  floorLight*=1.-.67*smoothstep(.34,1.,R.z);
  floorLight*=1.-.76*panel(R,vec3(-1.,-.37,.25),vec2(.67,1.26),.146);
  floorLight+=panel(R,vec3(.95,-.41,.4),vec2(.18,1.17),.196)*.97;
  float ceiling=.017+.48*smoothstep(.29,1.,R.y)+.3*smoothstep(-.51,.72,-R.z);
  ceiling+=panel(R,vec3(-.79,.93,-.33),vec2(.33,1.64),.034)*11.;
  ceiling+=panel(R,vec3(-.29,.92,-.62),vec2(.018,.85),.016)*1.3;
  ceiling+=panel(R,vec3(-.43,.54,1.),vec2(.24,.89),.37)*.085;
  ceiling+=panel(R,vec3(.9,.6,.01),vec2(.104,1.81),.054)*4.2;
  ceiling+=panel(R,vec3(.26,.26,-1.),vec2(1.02,.18),.027)*3.2;
  float chrome=mix(floorLight,ceiling,horizonLine);
  float light=.012+.37*chrome+.015*max(0.,N.y);
  light+=.10*sq(sat(dot(N,normalize(vec3(-.35,1.,.31)))));
  light*=mix(1.,.32,fres);
  light=mix(light,.009+.42*chrome,.64);
  light*=1.-.88*pow(1.-sat(dot(V,N)),3.);
  light+=.25*pow(1.-sat(dot(V,N)),18.);
  float color=onFilm(light*(1.+.13*spun+.063*n));
  color+=(.055*spun+.022*n)*(.52);
  color+=.009*(noise(metal*62.)-.5);

  gl_FragColor=vec4(vec3(color),coverage*visibility);
}`

const receiver=`
uniform float paper,visibility,radius,heightAboveFloor;
uniform vec3 groundSpot;
uniform vec2 viewport;
varying vec2 plane;
float sq(float x){return x*x;}
void main(){
  vec2 delta=(plane-groundSpot.xy)*viewport/groundSpot.z*radius;
  delta.y/=-.32;
  float gap=max(.02,heightAboveFloor-radius);
  vec2 offset=delta-vec2(.55,.29)*gap;
  float d=length(delta);
  float ambient=.143*exp(-sq(d/(radius*1.56+gap)));
  float keyShadow=.21*exp(-dot(offset,offset)/sq(radius*.7+gap*.92));
  float core=.44*exp(-sq(d/(radius*.21+gap*.71)))/(1.+2.7*gap);
  float shade=(ambient+keyShadow+core)*visibility*smoothstep(.42,.99,paper);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583715))))-.5;
  float grey=.952-.036*dot(plane,plane)+.01*grain;
  // Daylight reaches the horizon ahead of the corners.
  float mist=paper+paper*(1.-paper)*(.28-.22*dot(plane,plane));
  gl_FragColor=vec4(vec3(mix(grey,.052,shade)),mist);
}`

export function createField(renderer){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000)
  camera.position.z=3000
  const uniforms={
    time:{value:0},radius:{value:.81},heightAboveFloor:{value:1.24},
    basis:{value:new T.Matrix3()},visibility:{value:1},paper:{value:0},
    groundSpot:{value:new T.Vector3()},viewport:{value:new T.Vector2()}
  }
  const quad=new T.PlaneGeometry(2,2)
  const material=(vertexShader,fragmentShader)=>new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,vertexShader,fragmentShader
  })
  const backdrop=new T.Mesh(quad,material(`
    varying vec2 plane;
    void main(){plane=position.xy;gl_Position=vec4(plane,0.,1.);}
  `,receiver))
  backdrop.frustumCulled=false
  const sphere=new T.Mesh(quad,material(`
    varying vec2 disc;
    void main(){
      disc=position.xy*1.048;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position*1.048,1.);
    }
  `,pearl))
  sphere.frustumCulled=false
  scene.add(sphere)
  const smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp
  let px=0,py=0,pressure=0,hover=0
  function prepare(w,h,state,source,time,dt,mx,my,active){
    const small=w<=h
    const blend=smooth(state.unseal,.06,.94)
    const paper=state.studio
    const visibility=1-smooth(state.turn,.015,.62)
    const size=small?Math.min(.128*h,.258*w):Math.min(.21*h,.158*w)
    const baseX=small?0:.18*w,baseY=(small?.21:.036)*h
    const portrait=1-smooth(w/h,.63,1.43)
    const radius=.81-.159*portrait
    const awake=active&&!state.reduced&&state.unseal>.55&&state.turn<.05
    const pressed=awake&&(state.held||performance.now()<state.pulse)
    const follow=(n,v,rate)=>state.reduced?v:mix(n,v,1-Math.exp(-dt*rate))
    const dx=((mx-.5)*w-baseX)/size,dy=((my-.5)*h+baseY)/size
    const near=awake&&Math.hypot(dx,dy)<1.12
    hover=follow(hover,Number(near),near?4.7:7.6)
    pressure=follow(pressure,Number(pressed),pressed?9:5.7)
    px=follow(px,awake?Math.tanh(dx*.57):0,pressed?11:4)
    py=follow(py,awake?Math.tanh(dy*.57):0,pressed?11:4)
    const level=1.241+.034*Math.sin(time*1.42)-.074*hover*(1-pressure)
    const height=Math.max(radius+.116,level-(.135-.14*portrait+.17*py)*pressure)
    const yaw=.147*px,angle=.371-Math.atan((height-.986)/9.92)
    const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(angle),v=Math.sin(angle)
    uniforms.basis.value.set(c,-s*v,s*u, 0,u,v, -s,-c*v,c*u)
    const scale=size/radius
    const ax=scale*px*(.208-.16*portrait+pressure*(small?.22:.47))
    const az=py*(.15+.52*pressure)
    const limitX=Math.max(0,(small?.46:.214)*w-size)
    const cx=baseX+T.MathUtils.clamp(ax,-limitX,limitX)
    const cy=baseY+scale*((height-1.241)*u-(az-.05*py)*v)
    const r=mix(source?.z??size,size,blend)
    const x=mix(source?.x??cx,cx,blend)
    const y=mix(source?.y??cy,cy,blend)-size*.48*state.turn
    sphere.position.set(x,y,0)
    sphere.scale.setScalar(r)
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
    camera.updateProjectionMatrix()
    uniforms.time.value=time
    uniforms.visibility.value=visibility
    uniforms.radius.value=radius
    uniforms.heightAboveFloor.value=height
    uniforms.paper.value=paper
    uniforms.viewport.value.set(.5*w,.5*h)
    uniforms.groundSpot.value.set(2*x/w,2*(y-height*scale*u*(small?.80:.93))/h,size)
    if(paper>0){
      renderer.autoClear=paper===1
      renderer.render(backdrop,camera)
      renderer.autoClear=true
    }
  }
  function draw(){
    if(uniforms.visibility.value<=0)return
    renderer.autoClear=false
    renderer.render(scene,camera)
    renderer.autoClear=true
  }
  return {prepare,draw}
}
