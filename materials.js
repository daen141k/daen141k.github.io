import * as T from './assets/three.js'

// The same angular mask cuts the chromosphere and the brass. At totality
// it is large enough to expose the full depth of the bezel.
export const transit=`
uniform vec3 heliostat;
uniform float eclipse,travel;
vec3 eclipseShape(vec3 ray) {
  vec3 center=heliostat-cameraPosition;
  vec3 source=normalize(center);
  vec3 right=normalize(cross(source,vec3(0.,1.,0.)));
  vec3 up=cross(right,source);
  float r=mix(.087,3.65/length(center),smoothstep(.48,.65,travel));
  vec2 point=vec2(dot(ray,right),dot(ray,up))/r;
  float offset=2.14*(1.-smoothstep(.0,.8,eclipse));
  float moon=length(point-vec2(offset,offset*.113))-1.;
  return vec3(point,moon-2.*smoothstep(.78,.99,eclipse));
}
`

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
uniform float t,sound,station,opening,freeze,closeFocus;
${transit}
uniform vec2 drift;
uniform vec2 focus,mouse,screen;
uniform mat4 lightSpace;
uniform sampler2D occlusion;
uniform float texel;
float shade(vec3 point,vec3 normal){
  vec3 coord=(lightSpace*vec4(point+normal*.018,1.)).xyz*.5+.5;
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
  const u={aperture:{value:new T.Vector4(0,0,1,1)},attach:{value:0},wakes:{value:Array.from({length:6},()=>new T.Vector4(0,0,-10,0))},
    eclipse:{value:0},heliostat:{value:new T.Vector3()},closeFocus:{value:0},opening:{value:0},freeze:{value:0},travel:{value:0},drift:{value:new T.Vector2()},cut:{value:0},t:{value:0},sound:{value:0},station:{value:0},
    focus:{value:new T.Vector2()},mouse:{value:new T.Vector2()},screen:{value:new T.Vector2()},mirror:{value:null},
    mirrorMatrix:{value:new T.Matrix4()},occlusion:{value:null},texel:{value:1/2048},lightSpace:{value:new T.Matrix4()}}
  const shader=(vertexShader,fragmentShader,opts={})=>new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:noise+fragmentShader,...opts})
  const sky=shader(`
    varying vec2 ndc;
    varying vec3 direction;
    void main(){
      ndc=position.xy;
      vec4 view=inverse(projectionMatrix)*vec4(position.xy,1.,1.);
      direction=view.xyz*mat3(viewMatrix);
      gl_Position=vec4(position.xy,.99999,1.);
    }
  `,`
    varying vec3 direction;
    varying vec2 ndc;
    uniform vec4 aperture;
    uniform float attach;
    void main(){
      vec3 ray=normalize(direction);
      float y=ray.y;
      vec2 p=vec2(atan(-ray.x,-ray.z)-.48,y);
      vec3 source=normalize(heliostat-cameraPosition);
      vec3 e=eclipseShape(ray);
      if(attach>0. && cameraPosition.y>0.){
        vec2 point=(ndc-aperture.xy)/aperture.zw;
        vec2 offset=vec2(2.14,.24182)*(1.-smoothstep(.0,.8,eclipse));
        float moon=length(point-offset)-1.-2.*smoothstep(.78,.99,eclipse);
        e=mix(e,vec3(point,moon),attach);
      }
      float d=distance(ray,source);
      float radius=length(e.xy);
      float blur=max(.0001,fwidth(radius)*.82);
      float disk=(1.-smoothstep(1.-blur,1.+blur,radius))*step(0.,dot(ray,source));
      float air=exp(-d*4.3);
      // The cloud deck stretches along the horizon. Both cameras sample
      // the same volume so that the reflected sun follows the real one.
      vec2 field=p*vec2(3.9,14.)+vec2(.009*t,17.92);
      float cloud=fbm(field+.86*fbm(field*.69+vec2(.008*t,7.)));
      float thread=fbm(field*vec2(2.4,6.1)+vec2(.017*t,.0)+cloud*2.7);
      float body=.72*cloud+.28*thread;
      float plume=smoothstep(.415,.75,body);
      float high=smoothstep(.146,.491,y);
      vec3 horizon=mix(vec3(1.,.479,.247),vec3(1.,.76,.564),smoothstep(.01,.24,y));
      vec3 c=mix(horizon,vec3(.123,.143,.26),high);
      c=mix(c,vec3(.044,.075,.17),smoothstep(.39,.88,y)*.86);
      c+=vec3(.15,.077,.049)*exp(-abs(y-.29)*9.);
      c+=vec3(1.,.74,.412)*(.39*air+.17*exp(-d*12.));
      vec3 cloudColor=mix(vec3(.8,.32,.187),vec3(.255,.206,.325),high);
      c=mix(c,cloudColor,plume*(.23+.46*high));
      c+=vec3(.99,.52,.33)*(.13+.32*high)*smoothstep(.53,.73,thread)*(1.-plume);
      c+=vec3(1.,.66,.35)*.12*smoothstep(.52,.67,body)*(1.-smoothstep(.56,.66,body));
      // Cloud filaments catch the last rim of daylight. The horizon
      // remains backlit at totality, well below the projected dial.
      float dusk=max(smoothstep(.22,.91,travel),.79*station);
      float bands=exp(-max(0.,y)*7.1);
      vec3 umbra=mix(vec3(.067,.043,.092),vec3(.69,.259,.175),bands);
      umbra+=vec3(.23,.083,.05)*exp(-abs(y-.083)*11.);
      umbra+=vec3(.13,.105,.147)*(body-.38)+vec3(.19,.084,.063)*thread*bands;
      umbra+=vec3(.33,.096,.043)*exp(-d*3.1)*(1.-.7*plume);
      vec2 starGrid=p*vec2(368.,366.);
      vec2 starPoint=fract(starGrid)-.5;
      float stars=smoothstep(.987,1.,hash(floor(starGrid)))*exp(-dot(starPoint,starPoint)*14.);
      umbra+=stars*.44*smoothstep(.08,.31,y)*(1.-plume*.91);
      c=mix(min(c,vec3(1.)),umbra,dusk);
      float covered=1.-smoothstep(-blur,blur,e.z);
      float separation=abs(radius-1.);
      float spark=exp(-abs(e.z)*17.-separation*24.);
      vec3 sun=vec3(1.,.984,.816)-vec3(.0,.053,.085)*plume;
      sun=mix(sun,vec3(1.,.849,.511),eclipse);
      c=mix(c,sun,disk*(1.-plume*.24*(1.-eclipse))*(1.-covered));
      c=mix(c,vec3(.064,.037,.067),covered*disk*.99*(1.-smoothstep(.0,.32,closeFocus)));
      float eclipseLight=.44*eclipse*(1.-smoothstep(.015,.38,closeFocus));
      if(eclipseLight>.001){
        vec2 spoke=e.xy/max(radius,.001);
        float corona=fbm(spoke*11.3+vec2(.031*t,radius*.61));
        corona+=.25*noise(spoke*142.+radius*4.);
        float flame=exp(-separation*(8.4-4.3*corona))*(.087+.17*corona*corona);
        c+=vec3(1.,.484,.181)*(flame+.51*exp(-separation*74.)+1.55*spark)*eclipseLight;
        c+=vec3(.172,.048,.009)*exp(-separation*2.7)*eclipseLight*(.72+sound*.4);
      }
      c+=vec3(.07,.056,.031)*exp(-separation*3.)*(1.-dusk);
      c+=station*(1.-eclipse)*vec3(.24,.079,.014)*exp(-2.6*separation);
      c*=mix(vec3(1.),vec3(.89,.82,.91),station*(1.-eclipse)*(1.-disk));
      c*=1.-.45*eclipse;
      c+=freeze*vec3(.102,.043,.029);
      gl_FragColor=vec4(c+.027*(hash(gl_FragCoord.xy)-.5),1.);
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
      float type=paint.w;
      if(type < -2.5){
        float mist=exp(-max(pos.y,0.)*.83);
        gl_FragColor=vec4(paint.rgb+vec3(.071,.052,.069)*mist+.026*noise(pos.xz*1.43),1.);return;
      }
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
        vec3 duskRock=vec3(.069,.048,.085)+rock*vec3(.28,.155,.132);
        duskRock+=vec3(.41,.146,.094)*pow(sun,3.)*(.44+.56*ice);
        vec3 haze=vec3(.345,.144,.165)+vec3(.26,.084,.048)*valley+.066*(cloud-.45);
        float range=paint.r*.5;
        vec3 layer=mix(vec3(.142,.103,.188),vec3(.68,.292,.235),range);
        float light=smoothstep(.1,.98,sun)*(.08+.175*ice);
        layer+=vec3(1.,.572,.32)*(light*(.67+seams*.36)+.18*bank+.12*valley);
        layer+=vec3(.07,.043,.059)*(strata-.56+fractures*.32);
        layer+=vec3(.129,.066,.028)*exp(-abs(atan(-pos.x,-pos.z)-.58)*5.);
        layer=mix(layer,vec3(.989,.522,.312),range*.26*mist);
        vec3 land=mix(layer,mix(duskRock,haze,mist*.73),max(smoothstep(.22,.95,travel),station*.78));
        float low=1.-smoothstep(-2.,6.,pos.y);
        gl_FragColor=vec4(mix(land,vec3(.11,.062,.105),low*smoothstep(.55,.79,travel)),1.);return;
      }
      float shadow=shade(pos,n);
      vec2 uv=obj.xy+obj.z*vec2(.682,.417);
      float grit=noise(uv*43.);
      float weather=fbm(uv*3.8);
      float steel=step(.5,type);
      float up=clamp(n.y*.5+.5,0.,1.);
        float sideLight=max(0.,dot(n,normalize(vec3(-.84,.35,-.65))));
        vec3 dark=vec3(.034,.028,.061)+.16*paint.rgb*(.41+.42*up+.34*weather);
        float edge=pow(sideLight,3.)*mix(.085,.29,steel)*(.42+weather)*shadow;
        dark+=vec3(1.,.432,.158)*(edge+.014*up*grit);
        dark+=vec3(.21,.064,.03)*exp(-length(vec2(pos.x+.27,pos.y-2.37))*3.9);
        if(type>1.5)dark=paint.rgb;
        if(type>2.5)dark*=.75+.25*cos(t*3.);
      gl_FragColor=vec4(dark,1.);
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
      world.y+=.021*sin(.84*p.y+.26*p.x+t*.74)+.014*cos(.61*p.y-.51*p.x-t*.81);
      world.y+=.009*sin(p.x*1.63+p.y*2.09+t)+.013*sin(p.y*3.2+p.x*.72+t*1.4)+.007*cos(p.y*5.2-t*1.74);
      reflected=mirrorMatrix*vec4(world,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }
  `,`
    varying vec4 reflected;
    varying vec3 world;
    uniform sampler2D mirror;
    uniform vec4 wakes[6];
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
      // Concentric capillary waves perturb the same reflected image as
      // the wind. Positions are on the lake, independent of screen size.
      vec2 wake=vec2(0.);
      for(int j=0;j<6;j++){
        vec4 drop=wakes[j];
        float age=t-drop.z;
        if(age<0.||age>1.82)continue;
        vec2 delta=p-drop.xy;
        float len=length(delta);
        float front=len-age*1.52;
        if(abs(front)>.77)continue;
        float wave=sin(front*24.)*exp(-front*front*12.)*drop.w;
        wave*=smoothstep(.0,.11,age)*(1.-smoothstep(.1,1.82,age));
        wake+=wave*delta/max(len,.03);
      }
      dx+=.135*wake.x;
      dz+=.105*wake.y;
      float farSea=smoothstep(29.,90.,dist);
      vec2 delta=vec2(dx*.087+dz*.018,dz*.32)*(1.-farSea);
      vec3 reflection=texture2D(mirror,clamp(projected+delta,.003,.997)).rgb;
      vec3 eye=normalize(cameraPosition-world);
      float fresnel=.27+.7*pow(1.-clamp(eye.y+.24*dz,0.,1.),4.);
      vec3 c=mix(vec3(.065,.049,.097),reflection*vec3(1.,.901,.896),fresnel);
      vec3 ray=normalize(vec3(-eye.x,eye.y,-eye.z));
      vec3 sun=normalize(heliostat-cameraPosition);
      float glint=distance(ray,sun);
      float light=exp(-abs(atan(eye.x,eye.z)-atan(-sun.x,-sun.z)+dx*.33)*17.);
      float spec=pow(max(0.,1.-glint*.68),20.)*smoothstep(.11,.60,s+dz);
      c+=vec3(1.,.51,.218)*(.27*light+.83*spec)*smoothstep(.39,.72,s+dz);
      c+=vec3(.164,.072,.089)*smoothstep(.51,.84,s)*(.55+dx);
      c+=vec3(.238,.127,.072)*max(0.,dot(wake,vec2(.34,.86)));
      c+=vec3(.028,.021,.036)*(hash(gl_FragCoord.xy)-.5);
      c=mix(c,vec3(.343,.176,.198),.46*farSea);
      c=mix(c,vec3(.063,.036,.081)+reflection*.36,max(smoothstep(.24,.82,travel),station*.81));
      if(screen.y>=screen.x)c*=.46;
      float fade=1.-smoothstep(42.,123.,dist);
      gl_FragColor=vec4(c,fade*(1.-smoothstep(.48,.76,travel)));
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
      float amount=.235*cut*smoothstep(.16,.76,cloud)*exp(-9.*(p.y+.06)*(p.y+.06));
      vec3 color=mix(vec3(.145,.065,.132),vec3(1.,.664,.437),cloud);
      color*=.83+.47*exp(-dot(p-vec2(.24,0.),p-vec2(.24,0.))*3.);
      color+=.024*(hash(gl_FragCoord.xy)-.5);
      gl_FragColor=vec4(color,amount);
    }
  `,{transparent:true,depthWrite:false,depthTest:false})
  return {sky,solid,water,mist,u}
}
