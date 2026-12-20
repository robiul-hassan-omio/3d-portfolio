import { Inspector } from "./Inspector";
import * as T from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import type { SceneProps } from "./Stage";
import { texture, Vehicle } from "./truck";
import { input } from "@/lib/control";
import type { SiteConfig } from "@/lib/defaults";
const pi = Math.PI;
function lettering(txt: string, c: SiteConfig, low: boolean) {
  const width = low ? 512 : 1024,
    h = low ? 128 : 256,
    map = texture(() => {}, width, h);
  const canvas = map.image as HTMLCanvasElement,
    g = canvas.getContext("2d")!;
  const draw = (r: number) => {
    g.resetTransform();
    g.clearRect(0, 0, width, h);
    g.font =
      (c.typeface === "Anton" ? "400" : "800") + ' 160px "' + c.typeface + '"';
    const m = g.measureText(txt),
      t = m.actualBoundingBoxAscent || 146;
    g.translate(width * 0.006, h * 0.965);
    g.scale((width * 0.988) / m.width, (h * 0.92) / t);
    const grad = g.createLinearGradient(0, -t, 0, 0);
    grad.addColorStop(0, c.titleColor);
    grad.addColorStop(0.46, c.titleColor);
    grad.addColorStop(1, c.gradient);
    g.fillStyle = grad;
    g.strokeStyle = c.titleColor;
    g.lineWidth = c.outline;
    for (let i = 0; i < txt.length; i++) {
      const x = g.measureText(txt.slice(0, i)).width,
        k = T.MathUtils.clamp(r * (txt.length + 4) - i, 0, 4) * 0.25;
      g.globalAlpha = k;
      g.fillText(txt[i], x, (1 - k) ** 2 * 65);
      if (c.outline > 0) g.strokeText(txt[i], x, (1 - k) ** 2 * 65);
    }
    map.needsUpdate = true;
  };
  return { map, draw };
}
function Name({
  c,
  low,
  mobile,
  reduce,
}: {
  c: SiteConfig;
  low: boolean;
  mobile: boolean;
  reduce: boolean;
}) {
  const lines = useMemo(() => {
    const words = c.name.split(" ");
    return (
      mobile && words.length > 1
        ? [words.slice(0, -1).join(" "), words.at(-1)!]
        : [c.name]
    ).map((t) => lettering(t, c, low));
  }, [c, low, mobile]);
  const first = useRef(true);
  useEffect(() => {
    const obj = { v: reduce || !first.current ? 1 : 0 };
    const draw = () => lines.forEach((x) => x.draw(obj.v));
    document.body.dataset.title = "pending";
    draw();
    const tw = gsap.to(obj, {
      v: 1,
      duration: obj.v ? 0 : c.reveal,
      delay: obj.v ? 0 : 0.9,
      onUpdate: draw,
      onComplete: () => {
        document.body.dataset.title = "ready";
      },
    });
    first.current = false;
    return () => {
      tw.kill();
      lines.forEach((x) => x.map.dispose());
    };
  }, [lines, reduce, c]);
  return lines.map((x, i) => (
    <mesh
      key={i}
      position-y={(lines.length - 1 - i) * 0.94}
      scale-x={i ? 0.55 : 1}
      renderOrder={-1}
    >
      <planeGeometry />
      <meshBasicMaterial
        map={x.map}
        transparent
        depthTest
        depthWrite
        alphaTest={0.025}
        opacity={c.opacity}
        toneMapped={false}
      />
    </mesh>
  ));
}
const vertexShader = `varying vec3 v;varying vec4 clip;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=clip=projectionMatrix*viewMatrix*vec4(v,1.);}`;
const fragmentShader = `uniform vec3 base;uniform sampler2D mirror;uniform float opacity;uniform float az;varying vec3 v;varying vec4 clip;
float hash(vec2 p){return fract(sin(dot(p,vec2(113.337,74.759)))*33453.1);}
float noise(vec2 p){vec2 i=floor(p),s=smoothstep(0.,1.,fract(p));return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),s.x),s.y);}
void main(){
vec2 uv=clip.xy/clip.w*.5+.5;
vec2 p=v.xz;float n=noise(p*vec2(14.,84.))*.4+noise(p*vec2(8.,13.))*.4+.2*hash(gl_FragCoord.xy);
float d=length(p);float a=atan(p.y,p.x);float back=exp(-abs(p.y+3.7)*.47);
float beam=exp(-abs(abs(p.x)-3.4)*1.9)*back;
vec3 color=base*(.4+2.7*back+beam*6.)*(.63+n*.8);
vec3 echo=vec3(0.);if(opacity>0.){vec2 r=vec2(uv.x,1.-uv.y);r+=vec2(n-.5,n-.5)*vec2(.003,.009);
vec3 refl=texture2D(mirror,r,1.65+n).rgb;echo=refl*opacity*pow(1.-abs(uv.x-.5),1.5)*(.55+n*.55);}
float ring=1.-smoothstep(.005,.015,abs(d-3.22));float cut=step(.45,fract(a*1.91+.25));
color+=vec3(.15,.158,.175)*ring*(.2+.7*cut)*(.35+n)*smoothstep(.05,.5,uv.y);
color+=vec3(.09)*step(.87,fract(a*53.48))*step(3.13,d)*step(d,3.19);
vec2 aligned=p*mat2(cos(az),-sin(az),sin(az),cos(az));
color*=1.-.94*exp(-pow(length(aligned*vec2(.41,.97)),4.));
color*=smoothstep(-.07,.32,uv.y)*.88+.08;
color=mix(color,base,1.-smoothstep(.0,.24,uv.y));
color+=echo*(.04+.51*smoothstep(.03,.35,uv.y));color=mix(color,vec3(.024,.034,.048)*(.9+beam),smoothstep(7.,14.,d));gl_FragColor=vec4(color,1.-smoothstep(5.,13.,d));
#include <colorspace_fragment>
}`;
function backdrop(c: SiteConfig) {
  return texture(
    (g, w, h) => {
      g.fillStyle = c.environment;
      g.fillRect(0, 0, w, h);
      const spot = (x: number, y: number, r: number, a: string) => {
        const gradient = g.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, a);
        gradient.addColorStop(1, "#151a2200");
        g.fillStyle = gradient;
        g.fillRect(0, 0, w, h);
      };
      spot(w * 0.45, h * 0.68, w * 0.69, "#67717d");
      spot(w * 0.86, h * 0.5, w * 0.3, "#646974");
      const shade = g.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, "#020306f2");
      shade.addColorStop(0.3, "#08090d66");
      shade.addColorStop(0.69, "#07080a00");
      shade.addColorStop(1, "#020204");
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    },
    512,
    512,
  );
}
function road(words: string[], low: boolean) {
  return texture(
    (g, w, h) => {
      g.fillStyle = "#ced7de";
      g.font = "bold 90px 'Space Grotesk Variable'";
      g.textAlign = "center";
      g.fillText(words.join("     /     ").toUpperCase(), w / 2, h * 0.76, w);
    },
    low ? 512 : 1024,
    128,
  );
}
const up = new T.Vector3(),
  center = new T.Vector3(),
  look = new T.Vector3(),
  right = new T.Vector3();
export function Studio(p: SceneProps) {
  const { site, low, model, paint, reduced } = p,
    c = site.config;
  const { gl, scene, size, set, get } = useThree(),
    mobile = size.width < 0.8 * size.height;
  const [camera] = useState(
      () => new T.OrthographicCamera(-5, 5, 3, -3, 0.01, 80),
    ),
    [copy] = useState(() => camera.clone());
  const key = useRef<T.DirectionalLight>(null!),
    floor = useRef<T.Mesh>(null!),
    title = useRef<T.Group>(null!),
    rig = useRef<T.Group>(null!),
    flash = useRef<T.DirectionalLight>(null!),
    dust = useRef<T.Points>(null!);
  const [loaded, load] = useState(false);
  const bag = useRef({
    t: 0,
    angle: 0,
    height: 0,
    lag: 0,
    rot: 0,
    down: false,
    x: 0,
    y: 0,
    drag: 0,
    hit: false,
  });
  const target = useMemo(
    () =>
      new T.WebGLRenderTarget(low ? 128 : 512, low ? 64 : 320, {
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      }),
    [low],
  );
  const uniforms = useMemo(
    () => ({
      base: { value: new T.Color(c.floor) },
      mirror: { value: target.texture },
      opacity: { value: 0 },
      az: { value: 0 },
    }),
    [c, target],
  );
  const sky = useMemo(() => backdrop(c), [c]),
    roadMap = useMemo(
      () =>
        road(
          site.items
            .filter((x) => x.kind === "skill" && x.visible)
            .map((x) => x.title),
          low,
        ),
      [site, low],
    );
  useEffect(
    () => () => {
      sky.dispose();
      roadMap.dispose();
    },
    [sky, roadMap],
  );
  useEffect(() => () => target.dispose(), [target]);
  useEffect(() => {
    const prev = get().camera;
    set({ camera });
    scene.background = sky;
    return () => {
      set({ camera: prev });
      if (scene.background === sky) scene.background = null;
    };
  }, [sky, camera, get, scene, set]);
  const cb = useRef(p);
  cb.current = p;
  useEffect(() => {
    let live = true;
    Promise.all([
      document.fonts.load("400 160px Anton"),
      document.fonts.load('800 160px "Barlow Condensed"'),
    ]).then(() => {
      if (live) {
        load(true);
        cb.current.ready();
      }
    });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const el = gl.domElement,
      s = bag.current,
      point = new T.Vector2(),
      ray = new T.Raycaster();
    function down(e: PointerEvent) {
      const r = el.getBoundingClientRect();
      point.set(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      );
      ray.setFromCamera(point, camera);
      s.hit = !!ray.intersectObject(model.base, true).length;
      s.down = true;
      s.x = e.clientX;
      s.y = e.clientY;
      s.drag = 0;
      el.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!s.down) return;
      const dx = e.clientX - s.x,
        dy = e.clientY - s.y;
      s.x = e.clientX;
      s.y = e.clientY;
      s.drag += Math.abs(dx) + Math.abs(dy);
      if (e.buttons === 1 && s.drag > 4) {
        input.azimuth += dx * 0.007;
        input.elevation = T.MathUtils.clamp(
          input.elevation + dy * 0.003,
          -0.125,
          0.26,
        );
        input.drag = true;
      }
    }
    function end(e: PointerEvent) {
      if (s.down && s.hit && s.drag < 7 && e.type === "pointerup")
        cb.current.onTruck();
      s.down = false;
      input.drag = false;
    }
    const block = (e: Event) => e.preventDefault();
    el.style.cursor = "grab";
    el.style.touchAction = "pan-y";
    el.addEventListener("contextmenu", block);
    el.addEventListener("auxclick", block);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    return () => {
      el.style.cursor = "";
      el.removeEventListener("contextmenu", block);
      el.removeEventListener("auxclick", block);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
    };
  }, [gl, camera, model]);
  useFrame((_, dt) => {
    const s = bag.current,
      delta = Math.min(0.1, dt);
    if (loaded) s.t += delta;
    const intro = reduced
      ? 1
      : gsap.parseEase("power3.inOut")(Math.min(s.t / 2.45, 1));
    s.angle = T.MathUtils.damp(s.angle, input.azimuth, c.slide * 2, delta);
    s.height = T.MathUtils.damp(s.height, input.elevation, c.slide, delta);
    s.lag = T.MathUtils.damp(s.lag, s.angle, c.slide, delta);
    if (!input.drag && !reduced && s.t > 3) s.rot += c.spin * delta;
    const a = -s.angle,
      e = Math.max(0.11, c.elevation + s.height),
      theta = pi / 2 - c.angle + s.rot;
    const aspect = size.width / size.height,
      w =
        (mobile ? 6.03 : Math.max(c.framing, aspect * 4.35)) *
        (0.21 + 0.79 * intro),
      h = w / aspect;
    center.set(
      -1.49 * (1 - intro),
      T.MathUtils.lerp(0.38, 1 + (mobile ? 0.12 : 0.067) * h, intro),
      0.74 * (1 - intro),
    );
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
    camera.position
      .set(
        15 * Math.sin(a) * Math.cos(e),
        15 * Math.sin(e),
        15 * Math.cos(a) * Math.cos(e),
      )
      .add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    rig.current.rotation.y = theta * intro;
    input.studioYaw = theta;
    look.set(0, 0, -1).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const group = title.current;
    group.quaternion.copy(camera.quaternion);
    group.position
      .copy(center)
      .addScaledVector(look, c.distance)
      .addScaledVector(
        up,
        h * (mobile ? 0.064 : c.height - 0.5) +
          (reduced ? 0 : Math.sin(s.t) * 0.032),
      )
      .addScaledVector(
        right,
        T.MathUtils.clamp(s.angle - s.lag, -1, 1) * c.parallax * w,
      );
    group.scale.set(
      w * c.titleSize,
      Math.min(h * (mobile ? 0.144 : 0.265), w * (mobile ? 0.268 : 0.17)),
      1,
    );
    group.visible = c.visible && intro > 0.58;
    const pulse =
      !reduced && c.flashes
        ? Math.pow(Math.max(0, Math.sin(s.t * 1.57)), p.safe ? 12 : 85)
        : 0;
    key.current.intensity =
      c.key *
      (1 +
        (c.flashes && !reduced
          ? Math.pow(Math.max(0, Math.cos(s.t * 1.57)), p.safe ? 12 : 65) *
            (p.safe ? 0.13 : 0.57)
          : 0));
    flash.current.intensity = c.rim * (1 + pulse * (p.safe ? 0.22 : 0.78));
    group.children.forEach((o) => {
      const mat = (o as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material;
      mat.color.setScalar(1 + (low ? 0 : pulse * c.glow));
    });
    dust.current.rotation.y = s.t * 0.014;
    const u = (floor.current.material as T.ShaderMaterial).uniforms;
    u.az.value = rig.current.rotation.y;
    u.opacity.value = low ? 0 : c.reflection;
    u.mirror.value = target.texture;
    if (!low && c.reflection > 0) {
      copy.copy(camera);
      copy.position.y *= -1;
      look.copy(center);
      look.y *= -1;
      copy.lookAt(look);
      copy.updateMatrixWorld();
      floor.current.visible = false;
      const old = scene.background;
      scene.background = null;
      gl.setRenderTarget(target);
      gl.render(scene, copy);
      gl.setRenderTarget(null);
      scene.background = old;
      floor.current.visible = true;
    }
  }, 0);
  const pts = useMemo(
    () =>
      new Float32Array(
        Array.from(
          { length: c.particles * 3 },
          (_, i) =>
            Math.sin(i * 412.1) * [7, 3, 4][i % 3] + (i % 3 === 1 ? 2 : 0),
        ),
      ),
    [c.particles],
  );
  return (
    <>
      <hemisphereLight args={["#fff5e5", "#494453", 0.43]} />
      <directionalLight
        ref={key}
        color="#fff1d6"
        position={[-6 * Math.cos(c.lightAngle), 6, 6 * Math.sin(c.lightAngle)]}
        intensity={c.key}
      />
      <directionalLight ref={flash} color="#b7d8ff" position={[3, 3, -4]} />
      <group ref={rig}>
        {c.parts && <Inspector />}
        <Vehicle model={model} paint={paint} c={c} low={low} />
      </group>
      <group ref={title}>
        {loaded && <Name c={c} mobile={mobile} low={low} reduce={reduced} />}
      </group>
      <mesh
        ref={floor}
        renderOrder={-5}
        position-y={-0.01}
        rotation-x={-pi / 2}
      >
        <planeGeometry args={[30, 30]} />
        <shaderMaterial
          transparent
          {...{ vertexShader, fragmentShader, uniforms }}
        />
      </mesh>
      <mesh rotation-x={-pi / 2} position={[0, 0.002, 3.74]}>
        <planeGeometry args={[4.7, 0.45]} />
        <meshBasicMaterial
          map={roadMap}
          transparent
          depthWrite={false}
          opacity={0.09}
        />
      </mesh>
      <points ref={dust} visible={!low}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pts, 3]} />
        </bufferGeometry>
        <pointsMaterial
          transparent
          opacity={0.3}
          size={0.012}
          color="#ffe3b4"
        />
      </points>
    </>
  );
}
