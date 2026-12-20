import * as T from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Shapes } from "./Park";
import { dispose, texture } from "./truck";
import { input as io } from "@/lib/control";
import { select, type Site } from "@/lib/defaults";
import { stops } from "@/lib/route";
function pump() {
  const s = Shapes();
  s.cyl(0.9, 0.32, "#303346", [0, 0.16, 0]);
  s.box([1.06, 1.95, 0.74], "#e14c2f", [0, 1.14, 0]);
  s.box([1.24, 1, 0.83], "#ffead0", [0, 2, 0]);
  s.box([0.9, 0.54, 0.89], "#173339", [0, 2, 0]);
  s.box([0.67, 0.22, 0.91], "#60e0d2", [0, 2, 0]);
  s.box([1.27, 0.17, 0.86], "#d84334", [0, 2.6, 0]);
  s.cyl(0.24, 0.3, "#2c4758", [0, 2.78, 0]);
  s.add(new T.IcosahedronGeometry(0.26, 1), "#ffc542", [0, 3, 0]);
  s.box([0.25, 0.8, 0.31], "#233449", [0.69, 1.42, 0]);
  return s.mesh();
}
function label(text: string, color: string, bg: string, n = 512) {
  return texture(
    (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = color;
      g.font = "700 " + h * 0.59 + 'px "Space Grotesk Variable"';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w * 0.5, h * 0.53, w * 0.89);
    },
    n,
    n === 256 ? n : n / 4,
  );
}
function Station({
  spot,
  i,
  r,
}: {
  spot: ReturnType<typeof stops>[number];
  i: number;
  r: number;
}) {
  const group = useRef<T.Group>(null!),
    board = useRef<T.Group>(null!),
    beacon = useRef<T.Mesh>(null!);
  const stuff = useMemo(() => {
    const shape = Shapes(),
      tone = spot.skills ? "#8de7d9" : "#ff9f49";
    shape.add(
      new T.RingGeometry(r - 0.18, r, 40),
      tone,
      [0, 0.064, 0],
      0,
      -Math.PI / 2,
    );
    shape.cyl(r - 0.19, 0.03, "#343845", [0, 0.042, 0], 40);
    for (let a = 0; a < 20; a++) {
      const d = (a * Math.PI) / 10;
      shape.box(
        [0.12, 0.036, 0.53],
        tone,
        [Math.sin(d) * (r - 0.59), 0.073, Math.cos(d) * (r - 0.59)],
        d,
      );
    }

    return {
      base: shape.mesh(),
      fuel: pump(),
      map: label(
        "0" + (i + 1) + "   /   " + spot.title.toUpperCase(),
        "#112026",
        tone,
      ),
    };
  }, [spot, i, r]);
  useEffect(
    () => () => {
      dispose(stuff.base);
      dispose(stuff.fuel);
      stuff.map.dispose();
    },
    [stuff],
  );
  useFrame(({ camera }, dt) => {
    const d = Math.hypot(io.px - spot.x, io.pz - spot.z);
    const cameraDistance = Math.hypot(
      camera.position.x - spot.x,
      camera.position.z - spot.z + 3.5,
    );
    const lensToCar = Math.hypot(
      camera.position.x - io.px,
      camera.position.z - io.pz,
    );
    board.current.visible =
      !io.reading && d < 26 && cameraDistance > Math.max(7, lensToCar + 1.8);
    group.current.visible = io.reading
      ? io.zone === i
      : Math.hypot(io.px - spot.x - 3, io.pz - spot.z) > 2.6;
    const dock = io.reading && io.zone === i;
    group.current.position.x = dock
      ? io.px - spot.x - 3.36 * Math.sin(io.yaw) + 0.46 * Math.cos(io.yaw)
      : 3;
    group.current.position.z = dock
      ? io.pz - spot.z - 3.36 * Math.cos(io.yaw) - 0.46 * Math.sin(io.yaw)
      : 0;
    group.current.rotation.y = dock ? io.yaw + Math.PI / 2 : 0;
    group.current.position.y = T.MathUtils.damp(
      group.current.position.y,
      d < r + 9 ? 0 : -3.4,
      5,
      dt,
    );
    board.current.quaternion.copy(camera.quaternion);
    board.current.position.y = T.MathUtils.damp(
      board.current.position.y,
      io.zone === i && io.reading ? 5.85 : 4.85,
      4,
      dt,
    );
    beacon.current.scale.y = T.MathUtils.damp(
      beacon.current.scale.y,
      io.zone === i ? 2.2 : 0.36,
      6,
      dt,
    );
  });
  return (
    <group position={[spot.x, 0, spot.z]}>
      <primitive object={stuff.base} />
      <mesh ref={beacon}>
        <cylinderGeometry args={[r, r, 0.18, 40, 1, true]} />
        <meshBasicMaterial
          color={spot.skills ? "#82ffdc" : "#ff8925"}
          transparent
          opacity={0.26}
          depthWrite={false}
          side={T.DoubleSide}
        />
      </mesh>
      <group ref={group} position={[3, -3.4, 0]}>
        <primitive object={stuff.fuel} />
      </group>
      <group ref={board} position={[0, 4.85, -3.5]}>
        <mesh>
          <planeGeometry args={[6.8, 1.7]} />
          <meshBasicMaterial map={stuff.map} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
function Cargo({ site }: { site: Site }) {
  const ref = useRef<T.Group>(null!);
  const labels = useMemo(
    () =>
      select(site, "skill")
        .slice(0, 16)
        .map((s, i) =>
          label(
            (
              {
                JavaScript: "JS",
                Python: "Py",
                React: "⚛",
                Blender: "B",
              } as Record<string, string>
            )[s.title] || s.title,
            "#15232d",
            ["#ffcd54", "#4de3f6", "#f8f5df", "#68d3d2"][i % 4],
            256,
          ),
        ),
    [site],
  );
  useEffect(() => () => labels.forEach((t) => t.dispose()), [labels]);
  const selectCount = select(site, "project").length,
    time = useRef(0);
  useFrame((state, dt) => {
    const g = ref.current;
    g.visible = io.reading && io.zone === selectCount;
    if (!g.visible) {
      time.current = 0;
      return;
    }
    time.current += dt;
    g.position.set(io.px, 0, io.pz);
    g.rotation.y = io.yaw;
    g.children.forEach((box, i) => {
      const t = Math.max(0, time.current - i * 0.33);
      box.visible = t > 0;
      box.position.set(
        0.32,
        1.38 +
          Math.floor(i / 3) * 0.48 +
          Math.max(0, 6 - 9 * t * t) +
          0.14 * Math.abs(Math.sin(13 * t)) * Math.exp(-t),
        0.84 + (i % 3) * 0.5,
      );
      box.rotation.y = t < 0.83 ? t * 3 : 0;
    });
  });

  return (
    <group ref={ref}>
      {labels.map((tex, i) => (
        <group key={i}>
          <mesh>
            <boxGeometry args={[0.47, 0.47, 0.47]} />
            <meshStandardMaterial color="#263641" />
          </mesh>
          {[0, 1, 2, 3].map((j) => (
            <group rotation-y={(Math.PI / 2) * j} key={j}>
              <mesh position-z={0.237}>
                <planeGeometry args={[0.47, 0.47]} />
                <meshBasicMaterial map={tex} toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
export function Stops({ site }: { site: Site }) {
  const list = useMemo(() => stops(site), [site]),
    hose = useRef<T.InstancedMesh>(null!),
    tmp = useMemo(() => new T.Object3D(), []);
  useFrame(() => {
    const h = hose.current,
      spot = list[io.zone];
    h.visible = !!spot && io.reading;
    if (!h.visible) return;
    for (let i = 0; i < 64; i++) {
      const u = i / 63;
      // Route the hose outside the near-side arch, in chassis coordinates.
      const forward = 3.36 - 3.97 * u;
      const side = 0.81 + 0.87 * Math.sin(Math.PI * u);
      tmp.position.set(
        io.px - forward * Math.sin(io.yaw) + side * Math.cos(io.yaw),
        1.54 - u * 0.67 - 3.46 * u * (1 - u),
        io.pz - forward * Math.cos(io.yaw) - side * Math.sin(io.yaw),
      );
      tmp.updateMatrix();
      h.setMatrixAt(i, tmp.matrix);
    }
    h.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {list.map((spot, i) => (
        <Station key={spot.id} spot={spot} i={i} r={site.config.radius} />
      ))}
      <Cargo site={site} />
      <instancedMesh
        ref={hose}
        frustumCulled={false}
        args={[undefined, undefined, 64]}
      >
        <icosahedronGeometry args={[0.073, 1]} />
        <meshStandardMaterial color="#171923" />
      </instancedMesh>
    </>
  );
}
