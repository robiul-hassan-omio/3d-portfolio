import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { SiteConfig } from "@/lib/defaults";
import { input } from "@/lib/control";

export type Truck = {
  body: T.Group;
  wheels: T.Object3D[];
  base: T.Group;
  materials: Map<string, T.MeshStandardMaterial>;
  mixer: T.AnimationMixer;
  clips: T.AnimationClip[];
  cleanup: () => void;
};
export function dispose(root: T.Object3D) {
  const mats = new Set<T.Material>();
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) mats.add(m);
    }
  });
  mats.forEach((m) => {
    for (const t of Object.values(m)) if (t instanceof T.Texture) t.dispose();
    m.dispose();
  });
}
async function truck() {
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync("/f100.glb");
  const base = new T.Group(),
    body = new T.Group(),
    mats = new Map<string, T.MeshStandardMaterial>(),
    parts = new Map<string, T.BufferGeometry[]>();
  const raw = gltf.scene;
  raw.updateMatrixWorld(true);
  base.add(body);
  body.name = "Suspension";
  const gain = new T.Group();
  gain.name = "LampGain";
  base.add(gain);
  const wheels = ["FL", "FR", "RL", "RR"].map((id) => {
    const w = raw.getObjectByName("wheel_" + id)!;
    const a = w.clone();
    w.getWorldPosition(a.position);
    a.traverse((m) => {
      if (m instanceof T.Mesh) mats.set(m.material.name, m.material);
    });
    base.add(a);
    return a;
  });
  raw.traverse((o) => {
    if (!(o instanceof T.Mesh) || /^(tire|hubcap)_/.test(o.name)) return;
    const m = o.material as T.MeshStandardMaterial;
    mats.set(m.name, m);
    const list = parts.get(m.name) || [];
    list.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
    parts.set(m.name, list);
    o.geometry.dispose();
  });
  parts.forEach((list, key) => {
    const g = mergeGeometries(list);
    const mesh = new T.Mesh(g, mats.get(key));
    mesh.name = key;
    body.add(mesh);
    list.forEach((p) => p.dispose());
  });
  for (const scene of gltf.scenes.slice(1)) dispose(scene);
  const mixer = new T.AnimationMixer(base);
  return {
    body,
    wheels,
    base,
    materials: mats,
    mixer,
    clips: gltf.animations,
    cleanup() {
      mixer.stopAllAction();
      mixer.uncacheRoot(base);
      dispose(base);
    },
  };
}
export function useTruck() {
  const [model, set] = useState<Truck>();
  useEffect(() => {
    let active = true,
      asset: Truck | undefined;
    truck()
      .then((a) => {
        if (!active) {
          a.cleanup();
          return;
        }
        asset = a;
        set(a);
      })
      .catch((e) => {
        console.error(e);
        window.dispatchEvent(new Event("scene-error"));
      });
    return () => {
      active = false;
      asset?.cleanup();
    };
  }, []);
  return model;
}
export function texture(
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 256,
  h = w,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function glowMap() {
  return texture((g, w) => {
    const r = w / 2,
      gr = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [v, a] of [
      [0, 1],
      [0.1, 0.76],
      [0.28, 0.29],
      [0.62, 0.065],
      [1, 0],
    ])
      gr.addColorStop(v, "rgba(255,255,255," + a + ")");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
  });
}
const dir = new T.Vector3(),
  point = new T.Vector3(),
  eye = new T.Vector3();
export function Vehicle({
  model: m,
  c,
  paint,
  world = false,
  low = false,
}: {
  model: Truck;
  c: SiteConfig;
  paint: string;
  world?: boolean;
  low?: boolean;
}) {
  const flares = useRef<T.Group>(null!),
    tex = useMemo(() => glowMap(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const anim = useMemo(() => m.clips.map((a) => m.mixer.clipAction(a)), [m]);
  useEffect(() => {
    m.materials.get("Harvest Gold")!.color.set(paint);
    const glass = m.materials.get("Midnight glass") as T.MeshPhysicalMaterial;
    glass.color.set("#050a14");
    glass.roughness = 0.145;
    glass.specularIntensity = 0.56;
    glass.envMapIntensity = 0.72;
    const chrome = m.materials.get("Polished nickel")!;
    chrome.envMapIntensity = 1.4;
    const lamp = m.materials.get("Sealed beam")!;
    lamp.emissive.set(c.lamp);
    const tail = m.materials.get("Ruby")!;
    tail.emissive.set("#e51f10");
  }, [m, c, paint]);
  const time = useRef(0);
  const stroke = useMemo(
    () =>
      new T.ShaderMaterial({
        vertexShader:
          "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.018,1.);}",
        fragmentShader:
          "void main(){vec2 p=fract(gl_FragCoord.xy/4.)-.5;gl_FragColor=vec4(1.,.55,.12,smoothstep(.2,.44,length(p)));}",
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  const ink = useRef<T.Mesh>(null!);
  useEffect(() => () => stroke.dispose(), [stroke]);
  const beams = useRef<T.Group>(null!);
  const cone = useMemo(
    () =>
      texture((g, w, h) => {
        for (let i = 0; i < w; i++) {
          const a = 1 - i / w;
          const b = h * (0.12 + (i / w) * 0.38);
          const f = g.createLinearGradient(0, h / 2 - b, 0, h / 2 + b);
          f.addColorStop(0, "transparent");
          f.addColorStop(0.5, "rgba(255,255,255," + a * a + ")");
          f.addColorStop(1, "transparent");
          g.fillStyle = f;
          g.fillRect(i, 0, 1, h);
        }
      }),
    [],
  );
  useEffect(() => () => cone.dispose(), [cone]);
  useEffect(() => {
    time.current = 0;
    m.mixer.stopAllAction();
    m.body.position.setScalar(0);
    m.body.quaternion.identity();
    m.wheels.forEach((w) => {
      w.rotation.set(0, 0, 0);
      w.position.y = 0.354;
    });
    return () => {
      m.mixer.stopAllAction();
    };
  }, [m, world]);
  useFrame(({ camera }, dt) => {
    const running = !world || input.started,
      delta = Math.min(dt, 0.08);
    if (running) time.current += delta;
    else time.current = 0;
    // Keep the original clips for the garage. In the portfolio, suspension
    // handles motion and the engine only moves the body briefly at ignition.
    if (
      world &&
      running &&
      time.current < 1.5 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const start = anim.find((a) => a.getClip().name === "Engine_Start");
      if (start) {
        if (!start.isRunning()) start.reset().setLoop(T.LoopOnce, 1).play();
        start.setEffectiveWeight(
          0.16 * Math.sin((Math.PI * time.current) / 1.5),
        );
        m.mixer.update(delta);
      }
    } else if (anim.some((a) => a.isRunning())) m.mixer.stopAllAction();
    const gain = world
      ? Math.min(1, Math.max(0, (time.current - 0.21) / 0.45))
      : 1;
    m.materials.get("Sealed beam")!.emissiveIntensity = c.headlights * gain;
    m.materials.get("Ruby")!.emissiveIntensity =
      world && input.y < 0 ? 3 : 0.27;
    const group = flares.current;
    group.getWorldPosition(point);
    eye.copy(camera.position).sub(point).normalize();
    dir.set(-1, 0, 0).transformDirection(group.matrixWorld);
    const f = Math.max(0, dir.dot(eye)),
      power = c.flare * gain;
    if (ink.current)
      ink.current.visible = !world && c.comic && !low && input.drag;
    beams.current.children.forEach((o) => {
      (o as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material.opacity =
        power * (0.11 + 0.57 * f ** 3);
    });
    for (let i = 0; i < group.children.length; i++) {
      const obj = group.children[i] as T.Sprite;
      obj.material.opacity =
        power *
        (i % 3 === 0
          ? 0.65 + f ** 3
          : i % 3 === 1
            ? 0.19 + 0.66 * f ** 4
            : 0.04 + 0.9 * f ** 14);
    }
  });
  return (
    <>
      <mesh
        ref={ink}
        geometry={(m.body.getObjectByName("Harvest Gold") as T.Mesh).geometry}
        material={stroke}
        dispose={null}
        visible={false}
      />
      <group ref={beams}>
        {[-0.548, 0.548].map((z) => (
          <mesh
            key={z}
            position={[-3.82, 0.42, z]}
            rotation={[0, Math.PI, -0.15]}
          >
            <planeGeometry args={[2.64, 0.76]} />
            <meshBasicMaterial
              color={c.lamp}
              map={cone}
              blending={T.AdditiveBlending}
              transparent
              depthWrite={false}
              side={T.DoubleSide}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      <primitive object={m.base} dispose={null} />
      <group ref={flares} position={[-2.535, 0.626, 0]}>
        {[-0.548, 0.548].flatMap((z) =>
          [
            [0.88, 0.85],
            [2.8, 0.042],
            [6, 4],
          ].map(([w, h], i) => (
            <sprite
              key={z + ":" + i}
              scale={[w, h, 1]}
              position={[0, 0, z]}
              renderOrder={7}
            >
              <spriteMaterial
                transparent
                map={tex}
                toneMapped={false}
                blending={T.AdditiveBlending}
                color={c.lamp}
                depthWrite={false}
              />
            </sprite>
          )),
        )}
      </group>
      {!world &&
        [-0.548, 0.548].map((z) => (
          <mesh key={z} rotation-x={-Math.PI / 2} position={[-3.32, 0.018, z]}>
            <planeGeometry args={[2.9, 1.05]} />
            <meshBasicMaterial
              map={tex}
              color={c.lamp}
              transparent
              opacity={0.25 * c.flare}
              depthWrite={false}
              blending={T.AdditiveBlending}
            />
          </mesh>
        ))}
      <mesh position={[0, world ? 0.155 : 0.009, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[8.5, 4.9]} />
        <meshBasicMaterial
          color="#000000"
          transparent
          map={tex}
          opacity={0.94}
          depthWrite={false}
        />
      </mesh>
      <Exhaust c={c} world={world} low={low} />
    </>
  );
}
function Exhaust({
  c,
  world,
  low,
}: {
  c: SiteConfig;
  world: boolean;
  low: boolean;
}) {
  const ref = useRef<T.InstancedMesh>(null!);
  const state = useMemo(
    () => ({
      t: 0,
      temp: new T.Object3D(),
      alpha: new T.InstancedBufferAttribute(new Float32Array(46), 1),
    }),
    [],
  );
  useEffect(() => {
    ref.current.geometry.setAttribute("fade", state.alpha);
  }, [state]);
  useFrame((_, dt) => {
    if (world && !input.started) state.t = 0;
    else state.t += Math.min(dt, 0.08);
    const rate = Math.min(c.smoke, low ? 10 : 23),
      t = state.t - 2,
      a = ref.current;
    let count = 0;
    for (
      let j = Math.floor(t * rate);
      j >= 0 && j >= (t - 1.93) * rate && rate > 0;
      j--
    ) {
      const age = t - j / rate,
        u = age / (1.71 + 0.2 * Math.sin(35 * j));
      if (u >= 1) continue;
      const p = state.temp;
      p.position.set(
        2.48 + 0.69 * age + u * 0.25 * Math.sin(j * 6.7),
        0.172 + age * (0.73 + 0.24 * Math.sin(j * 33)) + 0.16 * age * age,
        -0.561 + 0.33 * Math.sin(4 * j) * u,
      );
      p.scale.setScalar(
        (0.082 + 0.014 * (j % 4)) *
          Math.min(1, 0.67 + age * 2) *
          (1 - 0.32 * u * u),
      );
      p.rotation.set(j + age * 0.6, age, j + u);
      p.updateMatrix();
      state.alpha.setX(count, Math.min(1, u * 16, (1 - u) * 4.2));
      a.setMatrixAt(count++, p.matrix);
    }
    state.alpha.needsUpdate = true;
    a.count = count;
    a.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, 46]}
      frustumCulled={false}
    >
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        onBeforeCompile={(shader) => {
          shader.vertexShader =
            "attribute float fade;varying float puff;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\n puff=fade;",
            );
          shader.fragmentShader =
            "varying float puff;\n" +
            shader.fragmentShader.replace(
              "#include <color_fragment>",
              "#include <color_fragment>\n diffuseColor.a*=puff;",
            );
        }}
        transparent
        opacity={world ? 0.8 : 0.42}
        color={world ? "#302e3a" : "#414655"}
        depthWrite={false}
        roughness={1}
      />
    </instancedMesh>
  );
}
