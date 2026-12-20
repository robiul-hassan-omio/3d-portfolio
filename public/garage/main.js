// F-100 / three.js r180. No CDN, backend or audio required.
const {T,GLTFLoader,MeshoptDecoder,OrbitControls,RoomEnvironment}=Studio;
const $=id=>document.getElementById(id);
async function load(){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if(location.protocol==='file:'){
    await new Promise((ok,fail)=>{
      const script=document.createElement('script');
      script.onload=ok;script.onerror=fail;script.src='./offline.js';document.head.append(script);
    });
    const {manifest,base64}=window.offlineTruck;
    return [await loader.parseAsync(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer,''),manifest];
  }
  return Promise.all([loader.loadAsync('../f100.glb'),fetch('../f100.manifest.json').then(r=>r.json())]);
}
function exhaust(config,anchor,world){
  const geo=new T.IcosahedronGeometry(1,0);
  const alpha=new T.InstancedBufferAttribute(new Float32Array(config.pool),1);
  geo.setAttribute('puffAlpha',alpha);
  const mat=new T.MeshStandardMaterial({color:config.color,roughness:1,flatShading:true,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute float puffAlpha; varying float vAlpha;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAlpha=puffAlpha;');
    s.fragmentShader='varying float vAlpha;\n'+s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=vAlpha;\n#include <opaque_fragment>');
  };
  const mesh=new T.InstancedMesh(geo,mat,config.pool);mesh.frustumCulled=false;mesh.name='Exhaust pool';world.add(mesh);
  const dummy=new T.Object3D(),pool=Array.from({length:config.pool},()=>({age:Infinity,origin:new T.Vector3(),v:new T.Vector3()}));
  const rand=([lo,hi])=>lo+Math.random()*(hi-lo);
  const curve=(pts,t)=>{for(let i=1;i<pts.length;++i){const [a,b]=pts[i-1],[x,y]=pts[i];if(t<=x)return T.MathUtils.lerp(b,y,(t-a)/(x-a))}return 0};
  let cursor=0,credit=0;
  return function tick(dt,emit){
    credit=emit?credit+dt*config.rate:0;
    while(credit>=1){
      credit--;const p=pool[cursor++%pool.length];
      p.age=0;p.life=rand(config.lifetime);p.radius=config.radii[Math.floor(Math.random()*config.radii.length)];
      p.a=Math.random()*2*Math.PI;p.w=rand(config.angularSpeed);
      anchor.getWorldPosition(p.origin);
      p.v.fromArray(config.velocity[0].map((v,j)=>rand([v,config.velocity[1][j]])));
    }
    let n=0;
    for(const p of pool){
      p.age+=dt;if(!(p.age<p.life))continue;
      const t=p.age,u=t/p.life;
      const d=-Math.expm1(-config.horizontalDrag*t)/config.horizontalDrag;
      dummy.position.copy(p.origin).addScaledVector(p.v,d);
      dummy.position.y+=p.v.y*(t-d);
      dummy.position.x+=config.spread*u*Math.sin(p.a+t*3);dummy.position.y+=.5*config.drift[1]*t*t;
      dummy.position.z-=config.spread*u*Math.cos(p.a+2*t);
      const a=p.a+t*p.w;dummy.rotation.set(.63*a,.43*a,a);
      dummy.scale.setScalar(p.radius*curve(config.scaleCurve,u));dummy.updateMatrix();
      mesh.setMatrixAt(n,dummy.matrix);alpha.setX(n++,curve(config.opacityCurve,u));
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=alpha.needsUpdate=true;
  };
}
// Low resolution reflected pass with mip filtering and an analytic contact shadow.
function studioFloor(scene,renderer,cam){
  const rt=new T.WebGLRenderTarget(512,320,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter});
  rt.texture.generateMipmaps=true;
  const mirror=cam.clone();
  const uniforms={reflection:{value:rt.texture},resolution:{value:new T.Vector2()},lamps:{value:0}};
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShaderMaterial({
    uniforms,vertexShader:`
    varying vec3 pos;
    void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:`
    uniform sampler2D reflection;
    uniform vec2 resolution;
uniform float lamps;
    varying vec3 pos;
    float blob(vec2 p){return exp(-dot(p,p));}
    void main(){
      vec2 uv=gl_FragCoord.xy/resolution;vec2 q=pos.xz;
      vec3 base=mix(vec3(.028,.046,.193),vec3(.219,.288,.51),blob((uv-vec2(.44,.59))*vec2(3.2,3.35)));
      base+=vec3(.19,.222,.31)*blob((uv-vec2(.095,.055))*vec2(2.55,2.85));
      base+=vec3(.076,.093,.112)*blob((uv-vec2(.76,.27))*vec2(3.7,4.));
      vec2 edge=max(abs(q)-vec2(1.86,.52),vec2(0.));
      base*=1.-.72*blob(edge/vec2(.68,.51));
      base*=1.-.70*blob((q-vec2(.21,.25))/vec2(2.59,1.12));
      base*=1.-.94*blob((abs(q)-vec2(1.49,.747))/vec2(.37,.195));
      vec4 reflected=texture2D(reflection,vec2(uv.x,1.-uv.y),4.25);
      base=mix(base,reflected.rgb,.15*reflected.a);
      base+=lamps*vec3(.111,.056,.019)*blob((vec2(q.x,abs(q.y))-vec2(-2.75,.548))/vec2(.36,.24));
      gl_FragColor=vec4(base,1.);
      #include <colorspace_fragment>
    }`
  }));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.002;scene.add(floor);
  return lightGain=>{
    uniforms.lamps.value=lightGain;
    renderer.getDrawingBufferSize(uniforms.resolution.value);
    mirror.copy(cam);mirror.position.y=-cam.position.y;
    const dir=cam.getWorldDirection(new T.Vector3());dir.y*=-1;
    mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
    floor.visible=false;renderer.setRenderTarget(rt);renderer.render(scene,mirror);
    renderer.setRenderTarget(null);floor.visible=true;
  };
}
// Studio reflection map. Broad, feathered sources give the crown one soft highlight.
function makeEnvironment(renderer){
  const w=512,h=256,pixels=new Float32Array(w*h*4);
  const lamps=[
    [new T.Vector3(.65,.48,-.61).normalize(),19,[5.8,5.75,5.6]],
    [new T.Vector3(-.77,.16,-.62).normalize(),34,[.92,1.03,1.3]],
    [new T.Vector3(-.29,.85,.46).normalize(),14,[1.5,1.7,2]],
    [new T.Vector3(.62,-.34,.71).normalize(),27,[1.36,1.7,2.01]],
    [new T.Vector3(.05,.18,.98).normalize(),18,[1.14,1.32,1.64]]
  ];
  const d=new T.Vector3();
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=(i/w-.5)*Math.PI*2,b=(j/h-.5)*Math.PI;
    d.set(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b));
    const o=(j*w+i)*4;
    pixels[o]=.10;pixels[o+1]=.118;pixels[o+2]=.21;pixels[o+3]=1;
    for(const [dir,power,color] of lamps){
      const f=Math.pow(Math.max(0,d.dot(dir)),power);
      for(let k=0;k<3;k++)pixels[o+k]+=color[k]*f;
    }
  }
  const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType);
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(tex);
  pmrem.dispose();tex.dispose();return target.texture;
}
// The part table owns all hit groups and commands. Ignore the floor, effects and proxies.
function createPicker({spec,truck,camera,orbit,canvas}){
  const config=spec.selection, catalog=config.actionCatalog;
  const groups=new Map(), targetFor=new Map(),hits=[];
  const ray=new T.Raycaster(),pointer=new T.Vector2();
  const panel=$('inspector'), label=$('partLabel'), tip=$('hoverName'), buttons=$('actions');
  const makeStyle=style=>new T.MeshBasicMaterial({...style,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false});
  const hoverMat=makeStyle(config.hoverStyle),chosenMat=makeStyle(config.selectedStyle);
  for(const part of spec.parts){
    const rule=part.interactions;
    if(!rule?.selectable||groups.has(rule.target))continue;
    const meshes=rule.hitMeshes.map(n=>truck.getObjectByName(n));
    const overlays=meshes.map(o=>{
      if(!o?.isMesh||targetFor.has(o))throw new Error('Invalid selection group '+rule.target);
      hits.push(o);targetFor.set(o,rule.target);
      const wash=new T.Mesh(o.geometry,hoverMat);
      wash.name='Selection overlay';wash.visible=false;wash.renderOrder=1;
      wash.raycast=()=>{};return wash;
    });
    groups.set(rule.target,{rule,meshes,overlays});
  }
  let hover=null,chosen=null,down=null;
  function pick(e){
    const r=canvas.getBoundingClientRect();
    pointer.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(pointer,camera);
    return targetFor.get(ray.intersectObjects(hits,false)[0]?.object)??null;
  }
  function paint(){
    for(const [key,{meshes,overlays}] of groups){
      for(const [i,wash] of overlays.entries()){
        wash.visible=key===chosen||key===hover;
        wash.material=key===chosen?chosenMat:hoverMat;
        if(wash.visible&&!wash.parent)meshes[i].add(wash);
        if(!wash.visible&&wash.parent)wash.removeFromParent();
      }
    }
  }
  function over(key,e){
    if(hover!==key){hover=key;paint()}
    const rule=groups.get(key)?.rule;
    canvas.style.cursor=down?'grabbing':rule?.hover.cursor||'grab';
    tip.hidden=!rule||key===chosen;
    if(!tip.hidden){
      tip.textContent=rule.label;
      tip.style.left=Math.min(innerWidth-tip.offsetWidth-10,e.clientX+14)+'px';
      tip.style.top=Math.min(innerHeight-44,e.clientY+14)+'px';
    }
  }
  function focus(action){
    const box=new T.Box3();
    for(const o of groups.get(chosen).meshes)box.expandByObject(o,true);
    const center=box.getCenter(new T.Vector3());
    const size=box.getSize(new T.Vector3()).length();
    camera.position.add(center.clone().sub(orbit.target));orbit.target.copy(center);
    camera.zoom=T.MathUtils.clamp(Math.min(camera.right-camera.left,camera.top-camera.bottom)/(size*action.padding),orbit.minZoom,action.maxZoom);
    camera.updateProjectionMatrix();orbit.update();
  }
  function select(key){
    chosen=key;paint();buttons.replaceChildren();panel.hidden=!key;tip.hidden=true;
    const rule=groups.get(key)?.rule;
    if(rule){
      label.textContent=rule.label;
      for(const id of rule.actions){
        const action=catalog[id],button=document.createElement('button');
        button.dataset.action=id;button.title=button.ariaLabel=action.label;
        button.textContent=action.command==='clearSelection'?'×':action.label;
        button.onclick=()=>{
          if(action.command==='clearSelection')select(null);
          else if(action.command==='frameSelection')focus(action);
          else if(action.buttonId)$(action.buttonId).click();
        };
        buttons.append(button);
      }
    }
    window.dispatchEvent(new CustomEvent('truck-selection',{detail:key}));
  }
  canvas.addEventListener('pointermove',e=>{
    if(down){
      if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>config.clickTolerancePx)down.drag=true;
      return;
    }
    if(e.pointerType!=='touch')over(pick(e),e);
  });
  canvas.addEventListener('pointerdown',e=>{
    if(down){down.drag=true;return}
    if(!e.isPrimary||e.button!==0)return;
    down={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};over(null,e);
  });
  canvas.addEventListener('pointerup',e=>{
    if(!down||e.pointerId!==down.id)return;
    const drag=down.drag;down=null;over(null,e);
    if(drag)return;
    const key=pick(e);select(key===chosen?null:key);
  });
  canvas.addEventListener('pointerleave',e=>over(null,e));
  canvas.addEventListener('pointercancel',e=>{down=null;over(null,e)});
  canvas.addEventListener('wheel',e=>over(null,e));
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){over(null,e);select(null)}});
  return {get selected(){return chosen},get hovered(){return hover},clear:()=>select(null),groups};
}

async function run(){
  const [gltf,spec]=await load();
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.83;renderer.outputColorSpace=T.SRGBColorSpace;
  document.body.prepend(renderer.domElement);
  const scene=new T.Scene(),truck=gltf.scene;scene.add(truck);
  const camera=new T.OrthographicCamera(-4,4,3,-3,.1,130);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.enablePan=false;orbit.enableDamping=true;orbit.minZoom=.68;orbit.maxZoom=3.6;
  orbit.maxPolarAngle=Math.PI*.475;orbit.minPolarAngle=.015;
  function reset(){const a=T.MathUtils.degToRad(45.7),e=T.MathUtils.degToRad(26.45);
    orbit.target.set(-.168,.20,-.14);
    camera.position.set(-Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)).multiplyScalar(14).add(orbit.target);
    camera.zoom=1;camera.updateProjectionMatrix();orbit.update()}
  function resize(){
    const ratio=innerWidth/innerHeight,width=Math.max(7.55,ratio*6.15);
    Object.assign(camera,{left:-width/2,right:width/2,top:width/ratio/2,bottom:-width/ratio/2});
    camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);
  }
  reset();resize();window.addEventListener('resize',resize);$('reset').onclick=reset;
  scene.environment=makeEnvironment(renderer);scene.environmentIntensity=.50;
  const reflect=studioFloor(scene,renderer,camera);
  function sun(col,strength,x,y,z){const d=new T.DirectionalLight(col,strength);d.position.set(x,y,z);scene.add(d);return d}
  const key=sun(0xffe5b8,1.35,-3.5,6,-3.5);
  sun(0xfff3da,.34,2,4,5);sun(0xd9e8ff,.62,5,4,-4);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:1,far:16});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00042;key.shadow.normalBias=.011;
  truck.traverse(o=>{if(o.isMesh){o.receiveShadow=o.castShadow=true;
    if(o.material.name==='Midnight glass'){o.material.envMapIntensity=.20}
    if(o.material.name==='Harvest Gold'){o.material.color.set('#c29714')}
    if(o.material.name==='Polished nickel'){o.material.envMapIntensity=.75;o.material.color.set('#bcc3cf')}
  }});
  scene.add(new T.HemisphereLight(0xfff5e8,0x626b99,.39));
  const debug=gltf.scenes.find(s=>s.name==='Physics');
  debug.traverse(o=>{if(o.isMesh)o.material=new T.MeshBasicMaterial({wireframe:true,color:o.name==='COL_full'?0xff9936:0x66fff4,depthTest:false,transparent:true,opacity:.55})});
  debug.visible=false;scene.add(debug);
  const find=n=>truck.getObjectByName(n);
  const tick=exhaust(spec.smoke,find(spec.smoke.anchor),scene);
  const beam=find('headlight_L').material,control=find('LampGain');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff3d2');grad.addColorStop(.27,'#ffd49956');grad.addColorStop(1,'#ffad5600');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const glow=new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(const name of spec.headlights.anchors){const sprite=new T.Sprite(glow);sprite.scale.setScalar(.49);sprite.position.x=-.014;find(name).add(sprite)}
  const mixer=new T.AnimationMixer(truck),[idle,start,spin]=spec.animations.map(c=>mixer.clipAction(T.AnimationClip.findByName(gltf.animations,c.name)));
  start.setLoop(T.LoopOnce,1);start.clampWhenFinished=true;
  let state='OFF',elapsed=0,override=null,spinning=false,gain=0;
  function setState(s){
    state=s;$('status').textContent=$('status').dataset.state=s;
    $('power').classList.toggle('running',s!=='OFF');$('power').querySelector('span').textContent=s==='OFF'?'Start engine':'Stop engine';
    window.dispatchEvent(new CustomEvent('engine-state',{detail:s}));
  }
  $('power').onclick=()=>{
    elapsed=0;override=null;
    if(state==='OFF'){start.reset().play();setState('CRANKING')}
    else{start.stop();idle.stop();setState('OFF')}
  };
  $('lights').onclick=()=>override=gain>.35?0:1;
  $('debug').onclick=()=>$('debug').setAttribute('aria-pressed',debug.visible=!debug.visible);
  $('spin').onclick=()=>{
    spinning=!spinning;if(spinning)spin.reset().play();else spin.stop();
    $('spin').setAttribute('aria-pressed',spinning);
  };
  window.addEventListener('keydown',e=>{const id={e:'power',l:'lights',c:'debug',w:'spin',r:'reset'}[e.key.toLowerCase()];if(id&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)$(id).click()});
  setState('OFF');
  const lens=new T.Color('#fff4da'),unlit=new T.Color('#747988');
  const picker=createPicker({spec,truck,camera,orbit,canvas:renderer.domElement});
  $('reset').onclick=()=>{picker.clear();reset()};
  let last=performance.now();
  renderer.setAnimationLoop(now=>{
    const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now;
    orbit.update();mixer.update(dt);if(state!=='OFF')elapsed+=dt;
    if(state==='CRANKING'&&elapsed>=start.getClip().duration){start.stop();idle.reset().play();mixer.update(0);setState('IDLE')}
    gain=override??(state==='CRANKING'?control.scale.x:state==='IDLE'?1:0);
    beam.emissiveIntensity=spec.headlights.emissiveStrength*gain;beam.color.copy(unlit).lerp(lens,gain);
    glow.opacity=.72*gain;$('lights').setAttribute('aria-pressed',gain>.35);
    tick(dt,elapsed>=spec.smoke.delay);
    const show=debug.visible;debug.visible=false;reflect(gain);debug.visible=show;renderer.render(scene,camera);
  });
  window.f100={camera,picker,scene,truck,mixer,gltf,spec,debug,renderer,get state(){return state},get gain(){return gain}};
}
run().catch(err=>{console.error(err);$('status').textContent='Load failed • check WebGL 2 and demo files'});