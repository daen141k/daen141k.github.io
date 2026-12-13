import * as T from './assets/three.js'

// Value noise in world space. No bitmaps or environment maps.
const noise = `
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fbm(vec2 p){
  mat2 m=mat2(1.67,-1.23,1.23,1.67);
  float a=.5,r=0.;
  for(int j=0;j<5;j++){r+=a*noise(p);p=m*p+13.2;a*=.5;}
  return r;
}
uniform float t,energy,sound,station,storm,travel,tape,opening,freeze;
uniform vec3 machine;
uniform vec3 pass;
uniform vec2 drift;
uniform vec2 focus,mouse,screen;
uniform mat4 lightSpace;
uniform sampler2D occlusion;
uniform float texel;
float shade(vec3 point,vec3 normal){
  float contact=1.-smoothstep(.42,.88,length(point-machine));
  vec3 coord=(lightSpace*vec4(point+normal*mix(.018,.0008,contact),1.)).xyz*.5+.5;
  if(coord.z<0.||coord.z>1.||min(coord.x,coord.y)<.005||max(coord.x,coord.y)>.995)return 1.;
  float lit=0.,weight=0.;
  vec2 tex=coord.xy/texel;
  vec2 center=floor(tex-.5)+.5;
  vec2 sub=tex-center;
  for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){
    vec2 p=vec2(float(x),float(y));
    vec2 w=max(vec2(0.),vec2(1.7)-abs(p-sub));
    float z=textureLod(occlusion,(center+p)*texel,0.).x;
    weight+=w.x*w.y;
    lit+=w.x*w.y*smoothstep(-.00048,.00032,z-coord.z+.00053);
  }
  float edge=max(abs(coord.x-.5),abs(coord.y-.5));
  return mix(.34+.66*clamp(lit/weight,0.,1.),1.,smoothstep(.36,.49,edge));
}
`
export function createMaterials(){
  const u={machine:{value:new T.Vector3()},opening:{value:0},freeze:{value:0},tape:{value:0},travel:{value:0},pass:{value:new T.Vector3()},drift:{value:new T.Vector2()},cut:{value:0},t:{value:0},energy:{value:0},sound:{value:0},station:{value:0},storm:{value:0},
    focus:{value:new T.Vector2()},mouse:{value:new T.Vector2()},screen:{value:new T.Vector2()},mirror:{value:null},
    mirrorMatrix:{value:new T.Matrix4()},occlusion:{value:null},texel:{value:1/2048},lightSpace:{value:new T.Matrix4()}}
  const shader=(vertexShader,fragmentShader,opts={})=>new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:noise+fragmentShader,...opts})
  const sky=shader(`
    varying vec2 v;
    void main(){v=uv;gl_Position=vec4(position.xy,.99999,1.);}
  `,`
    varying vec2 v;
    void main(){
      vec2 p=(v-focus)*vec2(screen.x/screen.y,1.);
      p+=.022*(mouse-.5)+drift;
      float y=p.y;
      float sun=.75*exp(-dot(p-vec2(.055,.014),p-vec2(.055,.014))*4.3);
      vec2 f=p*vec2(2.4,4.9)+vec2(.017*t,2.4);
      float cloud=fbm(f+fbm(f*.87+vec2(0.,.019*t))*1.6);
      float wisps=fbm(f*vec2(2.6,4.1)+vec2(.031*t,0.));
      float vapor=cloud*.81+wisps*.19;
      float overcast=smoothstep(.04,.44,y+.56*(vapor-.46));
      vec3 c=mix(vec3(.245,.342,.402),vec3(.039,.091,.128),overcast);
      c+=vec3(.465,.542,.585)*sun*(1.12-.75*overcast-vapor*.44);
      c+=vec3(.59,.71,.83)*(.53-vapor)*(.58+sun*.75);
      c+=storm*vec3(.43,.58,.63)*sun;
      c+=.07*exp(-abs(y+.16)*10.);
      c=mix(c,vec3(.215,.29,.327)+sun*.16,exp(-abs(y+.197)*14.)*.78);
      c+=.16*(wisps-.38)*exp(-abs(y+.142)*9.);
      c*=1.-.33*smoothstep(.3,1.2,abs(p.x));
      c+=.018*(hash(gl_FragCoord.xy)-.5);
      c=mix(c,vec3(.41,.481,.567)+vec3(.31)*sun,.52*travel);
      c+=freeze*vec3(.083,.103,.155);
      gl_FragColor=vec4(max(c,vec3(.013,.032,.046)),1.);
    }
  `,{depthWrite:false,depthTest:false})
  const solid=shader(`
    attribute vec4 finish;
    varying vec4 paint;
    varying vec3 pos,norm,obj;
    void main(){
      paint=finish;
      obj=position;
      #ifdef USE_INSTANCING
        obj=(instanceMatrix*vec4(obj,1.)).xyz;
      #endif
      pos=(modelMatrix*vec4(obj,1.)).xyz;
      norm=mat3(modelMatrix)*normal;
      #ifdef USE_INSTANCING
        norm=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }
  `,`
    varying vec4 paint;
    varying vec3 pos,norm,obj;
    void main(){
      vec3 n=normalize(norm);
      vec3 v=normalize(cameraPosition-pos);
      vec3 l=normalize(vec3(-9.,13.,8.));
      vec3 h=normalize(l+v);
      vec3 r=reflect(-v,n);
      float type=paint.w;
      bool alpine=distance(pos,pass)<distance(pos,vec3(0.));
      float airDepth=smoothstep(24.,96.,distance(cameraPosition,pos));
      if(type < -1.5){
        float dist=length(pos-cameraPosition);
        // Project striations along the rock face. The lee side keeps its
        // blue shadows, with wind-packed snow on ledges and in gullies.
        vec2 face=vec2(atan(-pos.x,-pos.z)*(89.+paint.r*43.),pos.y);
        vec2 vein=vec2(face.x+.23*face.y,face.y-.32*face.x);
        float strata=fbm(vein*vec2(.61,.26));
        float seams=fbm(vein*vec2(1.6,.47)+strata*2.);
        float fractures=fbm(vein*vec2(2.4,1.3)+vec2(strata*3.,seams*2.));
        float scree=abs(fractures-.49)*2.;
        vec3 facet=normalize(cross(dFdx(pos),dFdy(pos)));
        vec3 slope=normalize(mix(-n,facet,.35));
        float sun=max(0.,dot(slope,normalize(vec3(-.72,.62,-.3))));
        float line=pos.y+6.*strata-3.1*paint.r;
        float cap=smoothstep(8.,19.,line);
        float cover=.35*max(0.,slope.y)+.4*strata+.27*seams+.15*paint.g+.31*(1.-paint.b);
        float ice=cap*smoothstep(.75,.875,cover+.52*(fractures-.45)-.21*scree);
        float cracks=smoothstep(.16,.47,scree)*smoothstep(.2,.6,strata);
        vec3 slate=vec3(.066,.107,.144)*(.66+sun*.83+seams*.62);
        vec3 frost=vec3(.64,.77,.89)*(.51+.47*sun+.43*(seams-.4));
        vec3 rock=mix(slate,frost,ice)*(.76+.41*strata-.4*cracks+.34*(fractures-.44));
        float cloud=fbm(face*vec2(.049,.24)+vec2(t*.012,paint.r));
        float valley=1.-smoothstep(1.,13.+5.*paint.r,pos.y+6.*(cloud-.46));
        float bank=smoothstep(.35,.68,cloud)*valley;
        float mist=clamp(.06+.125*paint.r+.18*smoothstep(65.,205.,dist)+valley*.4+bank*.17,.0,.93);
        vec3 haze=mix(vec3(.335,.441,.52),vec3(.6,.69,.79),travel);
        haze+=.18*(cloud-.45)+.1*storm;
        gl_FragColor=vec4(mix(rock,haze,mist),1.);return;
      }
      float shadow=shade(pos,n);
      // Marine alloy. Fine abrasion and pitting are fixed to the model,
      // while the reflection bands follow the eye and the light.
      if(type>8.5){
        vec2 st=obj.xy+obj.z*vec2(.51,.32);
        float brushed=noise(st*vec2(.08,2.1));
        float clouds=fbm(st*.078);
        float wash=fbm(st*vec2(.41,.028));
        float pits=1.-smoothstep(.10,.24,noise(st*.84));
        float incidence=clamp(dot(n,v),0.,1.);
        float edgeLight=pow(1.-incidence,3.);
        float skyBand=exp(-abs(r.y-.17)*6.);
        float shine=pow(max(0.,dot(n,h)),26.);
        vec3 metal=paint.rgb*(.43+.58*max(0.,dot(n,l))+.15*n.y);
        metal+=vec3(.32,.44,.53)*(.67*edgeLight+shine+.38*skyBand);
        metal*=.76+.18*clouds+.15*brushed+.23*wash;
        if(type<9.5){
          float face=smoothstep(.72,.992,dot(n,vec3(.461,-.051,.886)));
          float level=clamp(obj.y*.0134,0.,1.);
          float sheen=exp(-abs(level-.48+.08*sin(.026*obj.x)+.33*v.y)*8.);
          vec3 plate=mix(vec3(.48,.60,.675),vec3(.94,.976,1.),smoothstep(.0,.92,level));
          plate+=vec3(.19,.21,.23)*sheen;
          plate+=.12*(clouds-.5)+.113*(brushed-.5)+.125*(wash-.5);
          plate+=.067*sin(v.x*12.+obj.x*.022+level*.74);
          plate-=.17*pits;
          vec3 bevel=vec3(.13,.21,.27)+vec3(.65,.77,.84)*max(0.,n.y)+.4*shine+.21*skyBand;
          metal=mix(bevel,plate,face);
          metal+=vec3(.33,.087,.047)*exp(-level*17.);
        }else{
          metal+=vec3(.045,.065,.08)*wash-.057*pits;
          metal+=vec3(.175,.027,.014)*exp(-abs(obj.y+138.)*.099)*max(0.,n.z);
          metal*=.49+.51*smoothstep(-300.,-90.,obj.y);
        }
        gl_FragColor=vec4(metal,1.);return;
      }
      if(type>7.5){
        float face=smoothstep(.68,.99,dot(n,normalize(vec3(.462,0.,.887))));
        vec3 enamel=mix(vec3(.085,.146,.19)+.36*max(0.,dot(n,l)),paint.rgb,face);
        float glint=pow(max(0.,dot(h,n)),32.)+.24*pow(1.-abs(dot(v,n)),3.);
        enamel+=glint*vec3(.69,.86,1.)+.052*noise(pos.xy*9.);
        gl_FragColor=vec4(enamel,1.);return;
      }
      if(type<-.5){
        float snowNoise=fbm(pos.xz*4.1);
        float fine=noise(pos.xz*61.);
        float d=distance(obj,vec3(0.,3.2,0.));
        float nearClock=smoothstep(.15,1.9,abs(obj.z)+max(0.,abs(obj.x)-2.9));
        float frost=.34+.47*max(0.,dot(n,l))+.145*snowNoise+.069*(fine-.5);
        vec3 snow=paint.rgb*frost*(.46+.54*shadow)*(.72+.28*nearClock);
        snow=mix(snow,vec3(.522,.606,.681),smoothstep(5.,30.,d)*.86);
        float hillNoise=fbm(pos.xz*vec2(.38,.09))-.5;
        float ice=smoothstep(-1.6,1.4,obj.y+1.2*(snowNoise-.5)+1.4*hillNoise+2.3*n.y-1.6);
        vec3 rock=vec3(.08,.121,.156)*(.38+snowNoise+.2*fine+.66*hillNoise+.4*dot(n,l));
        snow=mix(rock,snow,ice);
        vec3 haze=vec3(.26,.35,.406)+.15*ice+.12*travel;
        float grain=fbm(vec2(pos.x*8.+pos.y*3.,pos.z*18.));
        float scoured=smoothstep(.12,.58,1.-n.y+.26*grain-.045*fine);
        snow*=.965+.16*(grain-.4)-scoured*.29;
        vec2 delta=pos.xz-machine.xz;
        vec2 foot=vec2(dot(delta,vec2(.93937,-.34290)),dot(delta,vec2(.34290,.93937)));
        float ao=length(max(abs(foot)-vec2(.100,.085),0.));
        snow*=.32+.68*smoothstep(.0,.032,ao);
        // Wind shears a fine sheet of spindrift across exposed snow.
        float escarpment=smoothstep(5.,14.,obj.z+abs(obj.x)*.36);
        vec2 sweep=vec2(obj.x*.48+t*.69,obj.z*3.1+obj.y*1.9);
        float driftSnow=smoothstep(.55,.79,fbm(sweep+vec2(.55*hillNoise,.09*t)));
        snow=mix(snow,vec3(.76,.87,.94),(.13+.09*escarpment)*driftSnow*ice);
        float granular=noise(pos.xz*460.)-.5;
        float drift=fbm(pos.xz*vec2(24.,51.));
        snow+=(.078*granular+.168*(drift-.5))*ice*(1.-smoothstep(.5,3.,length(cameraPosition-pos)));
        float rift=fbm(vec2(.83*obj.x+.38*obj.y,.39*obj.y+.48*obj.z));
        float cracks=fbm(vec2(1.97*obj.x+.9*obj.y,obj.y*2.25+obj.z*1.1)+rift*4.);
        float ledge=smoothstep(.53,.76,n.y+1.05*(rift-.45)+.45*hillNoise+.8*(cracks-.47)-.1);
        vec3 stone=vec3(.085,.124,.173)*(.48+rift+.57*max(0.,dot(n,l)));
        snow=mix(snow,stone,escarpment*(1.-ledge)*.95)*(1.+escarpment*(cracks-.47)*.44);
        snow=mix(snow,haze,airDepth*.46);
        float foothills=exp(-abs(pos.y-1.6)*.33)*smoothstep(20.,50.,distance(cameraPosition,pos));
        snow=mix(snow,vec3(.17,.234,.265)+.09*hillNoise,foothills*.81);
        gl_FragColor=vec4(snow,1.);
        return;
      }
      vec2 uv=obj.xy+obj.z*vec2(.682,.417);
      float grit=noise(uv*43.);
      float weather=fbm(uv*3.8);
      float streaks=noise(vec2(uv.x*38.,obj.y*.95))*.35+noise(vec2(uv.x*9.,obj.y*.61))*.65;
      float steel=step(.5,type);
      float stone=.67+.58*(weather-.5)+.46*(grit-.5)+.55*(streaks-.4);
      float albedo=mix(stone,.89+.18*grit,steel);
      float dif=max(0.,dot(n,l));
      float rim=pow(1.-abs(dot(v,n)),3.);
      float glossy=pow(max(0.,dot(h,n)),mix(17.,62.,steel));
      float up=clamp(n.y*.5+.5,0.,1.);
      vec3 c=paint.rgb*albedo*(.29+.27*up+dif*.68);
      c*=vec3(.76,.895,1.);
      float shine=(.12+.6*steel)*(.27+.67*weather);
      c+=(rim*(.25+.4*up)+glossy)*shine*vec3(.68,.82,1.);
      c+=smoothstep(.05,.4,r.y)*(.18+.6*steel)*paint.rgb;
      c+=exp(-abs(r.y-.3)*15.)*shine*vec3(.31,.41,.5);
      if(!alpine){
        float dist=length(pos.xz);

        float ring=abs(length(pos.xy-vec2(0.,5.72))-3.63);
        float ao=smoothstep(-.2,1.6,pos.y);
        c*=.47+.53*ao;
        float red=.55*exp(-dist*1.5)+.175*exp(-ring*2.7)*max(0.,dot(n,normalize(vec3(-pos.x,5.72-pos.y,-pos.z))));
        c+=vec3(1.,.092,.047)*red*(1.+energy*3.);
        c+=vec3(.046,.066,.079)*exp(-abs(pos.y-.58)*1.6);
        c+=vec3(.033,.039,.043)*smoothstep(5.,10.,pos.y)*max(0.,n.y);
        float led=exp(-length(vec2(pos.x-.01,pos.y-2.2))*2.3);
        c+=vec3(.56,.038,.015)*led;
      }
      float rimLight=clamp(dot(n,normalize(vec3(.39,.73,-.84))),0.,1.);
      c+=vec3(.27,.34,.41)*pow(rimLight,3.)*mix(.5,1.,steel);
      c*=shadow;
      if(!alpine)c+=vec3(.025,.038,.049)*(.5+weather);
      if(alpine)c=mix(c,vec3(.437,.544,.636),.125);
      #ifdef PLAYER
      {
        float brush=noise(vec2(uv.x*3.,uv.y*432.));
        c=paint.rgb*(.55+.53*dif+.08*(brush-.5))*(.46+.54*shadow);
        c+=steel*vec3(.21,.25,.29)*(rim+glossy+.37*smoothstep(.35,.76,r.y));
        c+=vec3(.13,.15,.17)*exp(-abs(r.x+r.y*.7+.31)*4.)*steel;
        c+=.07*vec3(.52,.67,.91)*rim;
        c+=vec3(.094,.032,.011)*exp(-abs(obj.y+1.69)*5.)*sound;
      }
      #endif
      if(type>1.5)c=paint.rgb*(1.+energy*.4);
      if(type>2.5)c*=.44+.56*pow(max(0.,cos(2.7*t+pos.x)),5.);
      if(type>3.5)c=paint.rgb*(.25+sound*.72);
      if(type>4.5)c=paint.rgb*(.52+.48*abs(dot(n,l)))*(.65+.35*shadow)+vec3(.09,.025,.02);
      if(type>6.5)c=paint.rgb*(.43+.58*opening+.32*freeze);
      if(alpine)c=mix(c,vec3(.412,.493,.568),airDepth*.84);
      if(type>5.5&&type<6.5){
        vec3 dye=tape<.5?vec3(.93,.235,.134):tape<1.5?vec3(.22,.669,.79):tape<2.5?vec3(.94,.656,.175):vec3(.613,.483,.92);
        c=dye*(.82+.21*dif);
      }
      c+=.024*(hash(gl_FragCoord.xy)-.5);
      gl_FragColor=vec4(c,1.);
    }
  `,{side:T.DoubleSide})
  const water=shader(`
    uniform mat4 mirrorMatrix;
    uniform float t;
    varying vec4 reflected;
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      vec2 p=world.xz;
      world.y+=.073*sin(.84*p.y+.26*p.x+t*.74)+.062*cos(.61*p.y-.51*p.x-t*.81);
      world.y+=.047*sin(p.x*1.63+p.y*2.09+t)+.052*sin(p.y*3.2+p.x*.72+t*1.4)+.036*cos(p.y*5.2-t*1.74);
      reflected=mirrorMatrix*vec4(world,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }
  `,`
    varying vec4 reflected;
    varying vec3 world;
    uniform sampler2D mirror;
    float ripple(vec2 p){
      vec2 q=p*vec2(1.32,3.8);
      float a=noise(q+vec2(t*.48,t*.81));
      float b=noise(q*2.2+vec2(t*.96,-t*1.12)+a);
      float d=noise(q*4.43+vec2(t*.6,t*1.7)+b);
      return a*.52+b*.28+d*.2;
    }
    void main(){
      vec2 p=world.xz;
      vec2 projected=.5+.5*reflected.xy/reflected.w;
      float dist=length(world-cameraPosition);
      float s=ripple(p),dx=ripple(p+vec2(.045,0.))-s,dz=ripple(p+vec2(0.,.032))-s;
      float farSea=smoothstep(29.,90.,dist);
      vec2 delta=vec2(dx*.225+dz*.06,dz*.54)*(1.-farSea);
      vec3 reflection=texture2D(mirror,clamp(projected+delta,.003,.997)).rgb;
      vec3 eye=normalize(cameraPosition-world);
      vec3 normal=normalize(vec3(-dx*1.95,1.,-dz*1.54));
      float fresnel=.24+.50*pow(1.-clamp(dot(eye,normal),.0,1.),4.);
      vec3 c=mix(vec3(.045,.109,.141),reflection,fresnel);
      float crests=smoothstep(.68,.91,s+.35*abs(dz));
      float spark=pow(max(0.,dot(normal,normalize(eye+vec3(-.44,.24,-.87)))),34.);
      float coast=length(max(abs(p)-vec2(4.96,2.1),0.));
      float wake=exp(-coast*.77)*smoothstep(.36,.88,s+.2*cos(coast*5.-t*1.71+noise(p)*3.));
      c+=vec3(.49,.65,.76)*(crests*.47+smoothstep(.095,.28,dz)*.24+.42*wake);
      c+=vec3(.32,.44,.55)*spark*(.3+.7*s);
      c+=vec3(.012,.049,.063)*(1.-fresnel)*s;
      float red=exp(-abs(p.x+dx*7.-.51*(p.y-2.7))*1.55)*smoothstep(.32,.68,s);
      c+=vec3(.31,.43,.51)*smoothstep(.41,.82,s)*.33;
      c+=vec3(.18,.22,.24)*smoothstep(.2,.48,abs(dz))*(1.-smoothstep(6.,11.,length(p)));
      c+=vec3(.9,.064,.03)*red*(.51+energy)*(1.-smoothstep(.23,.49,travel));
      c*=.6+.4*shade(world,vec3(0.,1.,0.));
      c=mix(c,vec3(.206,.269,.304),farSea);

      float fade=1.-smoothstep(42.,123.,dist);
      gl_FragColor=vec4(c,fade);
    }
  `,{transparent:true,depthWrite:false})
  // A low bank of windblown mist between the two shores.
  const mist=shader(`
    varying vec2 uvFog;
    void main(){ uvFog=uv; gl_Position=vec4(position.xy,0.,1.); }
  `,`
    varying vec2 uvFog;
    uniform float cut;
    void main(){
      vec2 p=(uvFog-.5)*vec2(screen.x/screen.y,1.);
      vec2 wind=vec2(t*.28,t*.055);
      float vapor=fbm(p*vec2(2.4,4.6)+wind);
      float fine=fbm(p*vec2(5.,9.)+wind*1.6+vapor*1.9);
      float cloud=.61*vapor+.39*fine;
      float amount=.36*cut*smoothstep(.16,.76,cloud)*exp(-9.*(p.y+.06)*(p.y+.06));
      vec3 color=mix(vec3(.05,.105,.15),vec3(.69,.806,.872),cloud);
      color*=.83+.47*exp(-dot(p-vec2(.24,0.),p-vec2(.24,0.))*3.);
      color+=.024*(hash(gl_FragCoord.xy)-.5);
      gl_FragColor=vec4(color,amount);
    }
  `,{transparent:true,depthWrite:false,depthTest:false})
  return {sky,solid,water,mist,u}
}
