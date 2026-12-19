import * as T from './assets/three.js'

// Depth-aware focus for the two macro shots. The bay renders straight to the canvas.
export function macroLens(renderer,camera){
  const film=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    samples:Math.min(4,renderer.capabilities.maxSamples),
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const uniforms={
    picture:{value:film.texture},depth:{value:film.depthTexture},
    limits:{value:new T.Vector2(camera.near,camera.far)},
    optics:{value:new T.Vector3()},texel:{value:new T.Vector2()}
  }
  const lens=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D picture,depth;
      uniform vec2 limits,texel;
      uniform vec3 optics;
      varying vec2 v;
      void main(){
        float z=texture2D(depth,v).x;
        float range=limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
        float blur=smoothstep(optics.x,optics.x+optics.y,range)*optics.z;
        vec3 col=textureLod(picture,v,0.).rgb;
        if(blur>.01){
          vec2 offset=texel*exp2(blur)*.38;
          vec3 b=textureLod(picture,v+offset,blur).rgb;
          b+=textureLod(picture,v-offset,blur).rgb;
          b+=textureLod(picture,v+offset*vec2(-1,1),blur).rgb;
          b+=textureLod(picture,v+offset*vec2(1,-1),blur).rgb;
          col=mix(col,b*.25,smoothstep(0.,1.,blur));
        }
        col+=max(textureLod(picture,v,3.).rgb-.64,0.)*.095*min(1.,optics.z);
        gl_FragColor=vec4(col,1.);
      }`
  }))
  lens.frustumCulled=false
  const size=new T.Vector2()
  return function shoot(scene,q,phase){
    const deck=T.MathUtils.smoothstep(q,.71,1),spring=T.MathUtils.smoothstep(phase,.56,.99)
    const power=3.05*deck+1.93*spring
    if(power<.01){renderer.render(scene,camera);return}
    renderer.getDrawingBufferSize(size)
    film.setSize(size.x,size.y)
    uniforms.limits.value.set(camera.near,camera.far)
    uniforms.texel.value.set(1/size.x,1/size.y)
    uniforms.optics.value.set(deck>0?.81:7.15,deck>0?.73:2.95,power)
    renderer.setRenderTarget(film)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(lens,camera)
  }
}
