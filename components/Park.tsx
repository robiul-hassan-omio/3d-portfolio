import { forest, bushes } from "@/lib/chase";
import { models } from "./Imports";
import type { Site } from "@/lib/defaults";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useMemo, useEffect, useRef } from "react";
import { RigidBody, CuboidCollider, BallCollider } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { heard } from "@/lib/control";
import type { SiteConfig } from "@/lib/defaults";
import { dispose } from "./truck";
type Vec = [number, number, number];
const tau = 2 * Math.PI;
export function Shapes() {
  const parts: T.BufferGeometry[] = [];
  function add(
    g: T.BufferGeometry,
    col: string,
    [x, y, z]: Vec,
    ry = 0,
    rx = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (g !== geo) g.dispose();
    geo.deleteAttribute("uv");
    geo.rotateX(rx);
    geo.rotateY(ry);
    geo.translate(x, y, z);
    const t = new T.Color(col),
      v = new Float32Array(geo.attributes.position.count * 3);
    for (let j = 0; j < v.length; j += 3) t.toArray(v, j);
    geo.setAttribute("color", new T.BufferAttribute(v, 3));
    parts.push(geo);
  }
  return {
    add,
    box: (size: Vec, color: string, pos: Vec, a = 0) =>
      add(new T.BoxGeometry(...size), color, pos, a),
    cyl: (r: number, h: number, color: string, pos: Vec, n = 10, top = r) =>
      add(new T.CylinderGeometry(top, r, h, n), color, pos),
    mesh() {
      const geo = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      return new T.Mesh(
        geo,
        new T.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          roughness: 0.88,
        }),
      );
    },
  };
}
function park(c: SiteConfig) {
  const { box, cyl, mesh, add } = Shapes();
  box([114, 0.32, 114], c.sand, [0, -0.16, 0]);
  cyl(51, 0.14, "#e2a06f", [0, -0.06, 0], 48);
  const asphalt = "#434455",
    cream = "#ffeac2";
  function ring(r: number, w: number, y: number, color: string) {
    add(
      new T.RingGeometry(r - w, r + w, 96),
      color,
      [0, y, 0],
      0,
      -Math.PI / 2,
    );
  }
  ring(23, 5.5, 0.02, asphalt);
  ring(17.85, 0.085, 0.028, cream);
  ring(28.15, 0.085, 0.028, cream);
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64;
    box(
      [1.18, 0.025, 0.115],
      cream,
      [Math.sin(a) * 23, 0.028, Math.cos(a) * 23],
      a,
    );
  }
  box([12, 0.03, 61], asphalt, [0, 0.016, 0]);
  box([61, 0.03, 12], asphalt, [0, 0.017, 0]);
  for (let i = -9; i < 10; i++) {
    if (Math.abs(i) < 3) continue;
    box([0.11, 0.018, 1.4], cream, [0, 0.037, 3 * i]);
    box([1.4, 0.018, 0.11], cream, [3 * i, 0.037, 0]);
  }
  for (let i = 0; i < 19; i++) {
    for (const j of [-1, 1]) {
      const col = i % 2 ? "#e25c39" : cream;
      box([5.8, 0.65, 0.43], col, [(i - 9) * 5.8, 0.3, j * 53]);
      box([0.43, 0.65, 5.8], col, [j * 53, 0.3, (i - 9) * 5.8]);
    }
  }
  for (let i = 0; i < 38; i++) {
    const a = (tau * i) / 38,
      r =
        68 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) +
        5 * Math.sin(27 * i) ** 2,
      x = r * Math.cos(a),
      z = r * Math.sin(a),
      h = 5 + 16 * Math.sin(i * 4.71 + 0.41 * i) ** 2;
    cyl(12, h, "#bf6749", [x, h / 2 - 1, z], 7, 7);
    cyl(7.3, 1.1, "#efaa69", [x, h - 1, z], 7, 6.8);
    if (i % 3 === 0) cyl(5, h * 0.5, "#ad5946", [x, h * 1.22 - 1, z], 7, 3);
  }
  for (let i = 0; i < 48; i++) {
    const { x, z, h } = forest[i];
    cyl(0.28, h, "#804732", [x, h / 2, z], 7);
    cyl(1.6, h * 0.93, i % 2 ? "#30736a" : "#548870", [x, h, z], 7, 0.18);
    cyl(1.96, 0.025, "#b27653", [x, 0.02, z]);
    for (let j = 0; j < 3; j++)
      add(
        new T.DodecahedronGeometry(0.23 + j * 0.16),
        "#bd7553",
        [x + j * 0.91, 0.07, z + 2.13],
        j,
      );
  }
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 32 : -32,
      z = ((i % 3) - 1) * 17;
    box([0.22, 5, 0.22], "#613a33", [x, 2.5, z]);
    box([2, 0.27, 0.8], "#fff2bd", [x + Math.sign(-x), 5, z]);
    for (let j = 0; j < 5; j++)
      box([0.9, 0.5, 0.68], j % 2 ? cream : "#f1613e", [
        x + j * 0.83,
        4.5,
        z + 1.8,
      ]);
  }
  return mesh();
}
function Trees() {
  const ref = useRef<T.InstancedMesh>(null!);
  useEffect(() => {
    const obj = new T.Object3D();
    for (let i = 0; i < 60; i++) {
      const a = (tau * i) / 60,
        { x, z, top } = bushes[i];
      obj.position.set(x, 1, z);
      obj.scale.set(0.69, top - 1, 0.75);
      obj.rotation.y = a;
      obj.updateMatrix();
      ref.current.setMatrixAt(i, obj.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 60]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#6f9e78" flatShading />
    </instancedMesh>
  );
}
function Toys({ slots }: { slots: Set<number> }) {
  const pin = useMemo(() => {
    const s = Shapes();
    s.cyl(0.29, 0.92, "#fff5d4", [0, -0.17, 0], 10, 0.21);
    s.cyl(0.17, 0.22, "#db391f", [0, 0.38, 0]);
    s.cyl(0.195, 0.27, "#fff5d4", [0, 0.6, 0]);
    return s.mesh();
  }, []);
  const whistle = useMemo(() => {
    const s = Shapes();
    s.add(
      new T.CylinderGeometry(0.58, 0.58, 0.65, 14),
      "#e35228",
      [0, 0, 0],
      0,
      Math.PI / 2,
    );
    s.box([1.15, 0.4, 0.63], "#fa6a36", [0.7, 0.38, 0]);
    s.box([0.16, 0.12, 0.28], "#482f2f", [0.42, 0.55, 0]);
    return s.mesh();
  }, []);
  useEffect(
    () => () => {
      dispose(pin);
      dispose(whistle);
    },
    [pin, whistle],
  );
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
        return (
          <RigidBody
            key={i}
            position={[
              -10 + (i - (row * (row + 1)) / 2 - row / 2) * 0.93,
              0.77,
              -11 - row * 0.97,
            ]}
            colliders={false}
          >
            <CuboidCollider args={[0.24, 0.69, 0.24]} />
            <primitive object={pin.clone()} />
          </RigidBody>
        );
      })}
      {!slots.has(0) && (
        <RigidBody position={[-10, 1, -7]} colliders="ball" restitution={0.6}>
          <mesh>
            <sphereGeometry args={[0.84, 16, 12]} />
            <meshStandardMaterial color="#514586" />
          </mesh>
        </RigidBody>
      )}
      {!slots.has(1) && (
        <RigidBody position={[10, 1, -10]} colliders={false} restitution={0.82}>
          <BallCollider args={[1]} />
          <mesh>
            <icosahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color="#fff5db" flatShading />
          </mesh>
          <mesh>
            <icosahedronGeometry args={[1.023, 0]} />
            <meshBasicMaterial color="#202933" wireframe />
          </mesh>
        </RigidBody>
      )}
      {Array.from({ length: 9 }, (_, i) => (
        <RigidBody
          key={i}
          position={[11 + (i % 3) * 1.56, 0.88 + Math.floor(i / 3) * 1.61, 11]}
        >
          <mesh>
            <boxGeometry args={[1.5, 1.5, 1.5]} />
            <meshStandardMaterial
              color={["#288885", "#e96c3d", "#ffe291"][i % 3]}
            />
          </mesh>
        </RigidBody>
      ))}
      {!slots.has(2) && (
        <RigidBody
          position={[-8, 1, 8]}
          onCollisionEnter={(e) => {
            if (e.other.rigidBodyObject?.name === "pickup") heard("whistle");
          }}
        >
          <primitive object={whistle} />
        </RigidBody>
      )}
      {!slots.has(3) && (
        <RigidBody
          type="fixed"
          position={[-13, 0.92, 12]}
          rotation={[0.29, 0, 0]}
        >
          <mesh>
            <boxGeometry args={[6, 0.42, 8]} />
            <meshStandardMaterial color="#cc4b29" />
          </mesh>
          <mesh position={[0, 0.215, 0]}>
            <boxGeometry args={[0.26, 0.015, 7.95]} />
            <meshStandardMaterial color="#ffe6c1" />
          </mesh>
        </RigidBody>
      )}
    </>
  );
}
export function Park({ site, low }: { site: Site; low: boolean }) {
  const c = site.config;
  const slots = useMemo(
    () =>
      new Set(
        models(site, low)
          .filter((item) => item.kind === "prop")
          .map((item) => item.position),
      ),
    [site, low],
  );
  const ground = useMemo(() => park(c), [c]);
  useEffect(() => () => dispose(ground), [ground]);
  const sun = useRef<T.Mesh>(null!);
  useFrame(({ camera, scene }) => {
    if (!scene.background) scene.background = new T.Color(c.sky);
    sun.current.quaternion.copy(camera.quaternion);
  });
  return (
    <>
      <color attach="background" args={[c.sky]} />
      <fog attach="fog" args={[c.sky, 32, 104]} />
      <hemisphereLight args={["#fff6dd", "#e79063", 1.32]} />
      <directionalLight
        position={[-7, 15, 6]}
        intensity={2.2}
        color="#fff1cc"
      />
      <mesh ref={sun} position={[0, 22, -66]}>
        <circleGeometry args={[10, 40]} />
        <meshBasicMaterial color="#fff8d2" toneMapped={false} fog={false} />
      </mesh>
      <primitive object={ground} />
      <Trees />
      <RigidBody type="fixed" colliders={false}>
        {forest.map(({ x, z }, i) => {
          return (
            <CuboidCollider
              key={i}
              args={[0.275, 1.95, 0.275]}
              position={[x, 1.95, z]}
            />
          );
        })}
        <CuboidCollider position={[0, -0.47, 0]} args={[55, 0.5, 55]} />
        {[-1, 1].map((j) => (
          <group key={j}>
            <CuboidCollider position={[j * 53, 8, 0]} args={[0.5, 12, 55]} />
            <CuboidCollider position={[0, 8, j * 53]} args={[55, 12, 0.5]} />
          </group>
        ))}
      </RigidBody>
      <Toys slots={slots} />
    </>
  );
}
