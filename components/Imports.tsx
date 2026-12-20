import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { useState, useEffect } from "react";
import { RigidBody } from "@react-three/rapier";
import { select, type Site, type Item } from "@/lib/defaults";
import { heard, input } from "@/lib/control";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { dispose } from "./truck";
function Imported({ item, scale }: { item: Item; scale: number }) {
  const lift = useRef<T.Group>(null!);
  useFrame((_, dt) => {
    if (item.kind === "model" && lift.current)
      lift.current.position.y = T.MathUtils.damp(
        lift.current.position.y,
        Math.hypot(
          input.px - Math.cos(item.position * 2.4) * 31,
          input.pz - Math.sin(item.position * 2.4) * 31,
        ) < 18
          ? 0
          : -3 * scale,
        5,
        dt,
      );
  });
  const [model, set] = useState<T.Group>();
  useEffect(() => {
    let active = true,
      group: T.Group | undefined;
    const allowed = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const url = new URL(item.link, location.origin);
    if (
      !(
        url.origin === location.origin ||
        (allowed && url.origin === new URL(allowed).origin)
      ) ||
      !url.pathname.endsWith(".glb")
    )
      return;
    new GLTFLoader()
      .loadAsync(url.href)
      .then((asset) => {
        const obj = asset.scene;
        if (!active) {
          dispose(obj);
          return;
        }
        const box = new T.Box3().setFromObject(obj),
          size = box.getSize(new T.Vector3()).length(),
          center = box.getCenter(new T.Vector3());
        const ratio = (scale * 3) / Math.max(0.01, size);
        obj.scale.multiplyScalar(ratio);
        obj.position.sub(center.multiplyScalar(ratio));
        group = obj;
        set(obj);
      })
      .catch(() => console.warn("Model unavailable"));
    return () => {
      active = false;
      if (group) dispose(group);
    };
  }, [item, scale]);
  if (!model) return null;
  const a = item.position * 2.4;
  const slots: [number, number, number][] = [
    [-10, 1, -7],
    [10, 1, -10],
    [-8, 1, 8],
    [-13, 1, 12],
  ];
  const slot = item.kind === "prop" ? slots[item.position] : undefined;
  if (item.kind === "model")
    return (
      <group position={[Math.cos(a) * 31, 1.28, Math.sin(a) * 31]}>
        <group ref={lift} position-y={-3 * scale}>
          <primitive object={model} />
        </group>
      </group>
    );
  return (
    <RigidBody
      type={item.position === 3 ? "fixed" : "dynamic"}
      onCollisionEnter={(e) => {
        if (item.position === 2 && e.other.rigidBodyObject?.name === "pickup")
          heard("whistle");
      }}
      colliders="cuboid"
      position={slot || [Math.cos(a) * 31, 1.28, Math.sin(a) * 31]}
    >
      <primitive object={model} />
    </RigidBody>
  );
}
export function models(site: Site, low: boolean) {
  return [...select(site, "prop"), ...select(site, "model")]
    .filter((i) => i.link.endsWith(".glb"))
    .slice(0, low ? 2 : 5);
}
export function Imports({ site, low }: { site: Site; low: boolean }) {
  return models(site, low).map((item) => (
    <Imported key={item.id} item={item} scale={site.config.propScale} />
  ));
}
