import { ChaseBoom } from "@/lib/chase";
import { Imports } from "./Imports";
import { Stops } from "./Stops";
import { nearby, stops } from "@/lib/route";
import * as T from "three";
import {
  Physics,
  RigidBody,
  CuboidCollider,
  useRapier,
  useBeforePhysicsStep,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useMemo } from "react";
import type { SceneProps } from "./Stage";
import { Vehicle } from "./truck";
import { Park } from "./Park";
import { input as io, heard } from "@/lib/control";
import manifest from "@/public/f100.manifest.json";
const zero = { x: 0, y: 0, z: 0 },
  up = { x: 0, y: 1, z: 0 };
function Pilot(p: SceneProps) {
  const { world } = useRapier(),
    body = useRef<RapierRigidBody>(null!),
    c = p.site.config;
  const controller = useRef<ReturnType<
    typeof world.createVehicleController
  > | null>(null);
  const list = useMemo(() => stops(p.site), [p.site]);
  const s = useMemo(
    () => ({
      timeout: 0,
      pause: 0,
      reset: io.reset,
      jump: io.jump,
      steer: 0,
      yaw: 0,
      distance: 0,
      first: true,
      impact: 0,
      lastSpeed: 0,
      air: 0,
      forward: new T.Vector3(),
      vel: new T.Vector3(),
      pos: new T.Vector3(),
      target: new T.Vector3(),
      q: new T.Quaternion(),
      right: new T.Vector3(),
      anchor: new T.Vector3(),
      viewForward: new T.Vector3(),
      viewRotation: new T.Quaternion(),
      boom: new ChaseBoom(),
      distanceView: 0,
      height: 0,
      lead: 0,
      focusHeight: 0,
      velocity: 0,
      drift: false,
      landed: true,
    }),
    [],
  );
  const root = useRef<T.Group>(null!),
    shadow = useRef<T.Mesh>(null!),
    frame = useRef<T.Group>(null!),
    skids = useRef<T.InstancedMesh>(null!),
    sparks = useRef<T.InstancedMesh>(null!);
  const marks = useMemo(
    () => ({
      i: 0,
      last: new T.Vector3(),
      point: new T.Object3D(),
      hit: new T.Vector3(),
    }),
    [],
  );
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    const b = body.current,
      v = world.createVehicleController(b);
    controller.current = v;
    v.indexUpAxis = 1;
    v.setIndexForwardAxis = 2;
    p.model.wheels.forEach((w, i) => {
      v.addWheel(
        { x: -w.position.z, y: 0.68, z: w.position.x },
        { x: 0, y: -1, z: 0 },
        { x: 1, y: 0, z: 0 },
        0.39,
        0.354,
      );
      v.setWheelSuspensionStiffness(i, c.spring);
      v.setWheelSuspensionCompression(i, 4.4);
      v.setWheelSuspensionRelaxation(i, 5.1);
      v.setWheelMaxSuspensionTravel(i, 0.22);
      v.setWheelMaxSuspensionForce(i, 18000);
      v.setWheelFrictionSlip(i, c.grip);
    });
    skids.current.count = 0;
    io.loaded = true;
    latest.current.arrived();
    return () => {
      controller.current = null;
      io.loaded = false;
      world.removeVehicleController(v);
    };
  }, [world, c, p.model]);
  useBeforePhysicsStep(() => {
    const b = body.current,
      v = controller.current;
    if (!b || !v) return;
    const pos = b.translation(),
      rot = b.rotation(),
      vel = b.linvel();
    if (
      s.reset !== io.reset ||
      pos.y < -3 ||
      Math.abs(pos.x) > 55 ||
      Math.abs(pos.z) > 55 ||
      Math.abs(rot.x) > 0.72 ||
      Math.abs(rot.z) > 0.72
    ) {
      b.setTranslation({ x: 0, y: 0.24, z: 0 }, true);
      b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      b.setLinvel(zero, true);
      b.setAngvel(zero, true);
      s.reset = io.reset;
      s.first = true;
      io.zone = -1;
      io.reading = false;
      s.yaw = 0;
      s.steer = 0;
      s.lastSpeed = 0;
      s.velocity = 0;
      s.air = 0;
      return;
    }
    s.pos.copy(pos);
    s.q.copy(rot);
    s.forward.set(0, 0, -1).applyQuaternion(s.q);
    s.vel.copy(vel);
    const speed = s.vel.dot(s.forward);
    io.speed = speed;
    const keys = io.keys,
      boost = keys.has("ShiftLeft") || keys.has("ShiftRight"),
      drifting = keys.has("KeyX");
    let gas =
      io.y +
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
      Number(keys.has("KeyS") || keys.has("ArrowDown"));
    let steer =
      io.x +
      Number(keys.has("KeyA") || keys.has("ArrowLeft")) -
      Number(keys.has("KeyD") || keys.has("ArrowRight"));
    if (steer || gas) {
      io.tour = false;
      io.goal = -1;
      io.reading = false;
    }
    io.px = pos.x;
    io.pz = pos.z;
    io.yaw = Math.atan2(-s.forward.x, -s.forward.z);
    const last = io.zone;
    io.zone = nearby(pos, list, c.radius);
    if (last !== io.zone && io.zone >= 0)
      window.dispatchEvent(new CustomEvent("mile", { detail: "zone" }));
    if (last !== io.zone && !io.tour) io.reading = false;
    const stop = list[io.goal];
    if (stop) {
      if (io.zone === io.goal && io.reading) {
        if (io.tour && ++s.pause >= c.tourPause * 60) {
          s.pause = 0;
          io.goal++;
          io.reading = false;
          if (!list[io.goal]) {
            io.tour = false;
            io.goal = -1;
          }
        }
      } else {
        const dx = stop.x - pos.x,
          dz = stop.z - pos.z,
          d = Math.hypot(dx, dz);
        if (d < 2.25) {
          io.reading = true;
          if (!io.tour) io.goal = -1;
          s.pause = 0;
          s.timeout = 0;
        } else {
          const angle = Math.atan2(-dx, -dz),
            current = Math.atan2(-s.forward.x, -s.forward.z),
            err = Math.atan2(
              Math.sin(angle - current),
              Math.cos(angle - current),
            );
          // A limited yaw assist aligns the nose before engaging the powered wheels.
          b.setAngvel(
            { x: 0, y: T.MathUtils.clamp(err * 4, -2.3, 2.3), z: 0 },
            true,
          );
          steer = T.MathUtils.clamp(err * 1.35, -0.55, 0.55);
          gas =
            Math.abs(err) > 0.72
              ? 0
              : T.MathUtils.clamp(
                  (Math.min(d * 0.95, 11) - speed) * 0.45,
                  -0.55,
                  1,
                );
          if (++s.timeout > 630) {
            b.setTranslation({ x: stop.x, y: 0.1, z: stop.z + 1 }, true);
            b.setLinvel(zero, true);
            s.timeout = 0;
            s.first = true;
          }
        }
      }
    } else s.timeout = 0;
    if ((gas || steer || io.goal >= 0) && !io.started) {
      io.started = true;
      heard("start");
    }
    if (io.reading) {
      gas = 0;
      steer = 0;
    }
    s.steer = T.MathUtils.damp(
      s.steer,
      (steer * c.steer) / (1 + Math.abs(speed) * 0.059),
      9,
      1 / 60,
    );
    io.steering = s.steer;
    const brake = io.reading || gas * speed < -1.3;
    s.drift =
      (drifting || (Math.abs(steer) > 0.69 && Math.abs(speed) > 10)) &&
      Math.abs(speed) > 3;
    if (gas || steer || io.jump !== s.jump) b.wakeUp();
    let contacts = 0;
    for (let i = 0; i < 4; i++) {
      if (v.wheelIsInContact(i)) contacts++;
      v.setWheelSteering(i, i < 2 ? s.steer : 0);
      v.setWheelEngineForce(
        i,
        brake || Math.abs(speed) > c.limit * (boost ? 1.4 : 1)
          ? 0
          : gas * c.power * (boost ? c.boost : 1),
      );
      v.setWheelBrake(i, brake ? 85 : !gas ? 9 : 0);
      v.setWheelFrictionSlip(i, s.drift && i >= 2 ? c.grip * 0.19 : c.grip);
      v.setWheelSideFrictionStiffness(i, s.drift && i >= 2 ? 0.21 : 1);
    }
    if (io.jump !== s.jump && io.zone < 0 && contacts > 1) {
      b.applyImpulse({ x: 0, y: b.mass() * c.jump, z: 0 }, true);
      heard("jump");
    }
    s.jump = io.jump;
    if (!contacts) s.air++;
    else {
      if (s.air > 12) heard("land", Math.min(s.air / 45, 1));
      s.air = 0;
    }
    if (Math.abs(speed - s.lastSpeed) > 3.4) {
      s.impact = 1;
      marks.hit
        .copy(s.pos)
        .addScaledVector(s.forward, Math.sign(s.lastSpeed) * 2.1);
      heard("crash", Math.min(1, Math.abs(speed - s.lastSpeed) / 13));
    }
    s.lastSpeed = speed;
    v.updateVehicle(1 / 60);
    const tilt = s.right.copy(up).applyQuaternion(s.q);
    b.applyTorqueImpulse({ x: -tilt.z * 72, y: 0, z: tilt.x * 72 }, false);
    s.distance += speed / 60 / 0.354;
    p.model.wheels.forEach((w, i) => {
      w.position.y = T.MathUtils.damp(
        w.position.y,
        0.68 - (v.wheelSuspensionLength(i) ?? 0.32),
        30,
        1 / 60,
      );
      w.rotation.set(0, i < 2 ? s.steer : 0, s.distance, "YXZ");
    });
    frame.current.rotation.x = T.MathUtils.damp(
      frame.current.rotation.x,
      -s.steer * speed * 0.014,
      8,
      1 / 60,
    );
    frame.current.rotation.z = T.MathUtils.damp(
      frame.current.rotation.z,
      brake ? 0.047 * Math.min(1, Math.abs(speed) / 3) : -gas * 0.022,
      8,
      1 / 60,
    );
    if (s.drift && contacts && marks.last.distanceToSquared(s.pos) > 0.05) {
      marks.last.copy(s.pos);
      for (const x of [-0.77, 0.77]) {
        const o = marks.point;
        o.position.set(x, 0, 1.49).applyQuaternion(s.q).add(s.pos);
        o.position.y = 0.055;
        o.rotation.set(0, Math.atan2(-s.forward.x, -s.forward.z), 0);
        o.updateMatrix();
        skids.current.setMatrixAt(marks.i++ % 180, o.matrix);
      }
      skids.current.count = Math.min(180, marks.i);
      skids.current.instanceMatrix.needsUpdate = true;
    }
  });
  function checkBody(other: RapierRigidBody) {
    // R3F mounts a rigid body before its auto-colliders on direct entry.
    // Calling collider(0) on an empty Rapier body traps in WASM.
    const count = other.numColliders();
    if (!count || other.handle === body.current?.handle || count > 8) return;
    const pos = other.translation();
    if (
      Math.abs(pos.x - s.anchor.x) > s.distanceView + 5 ||
      Math.abs(pos.z - s.anchor.z) > s.distanceView + 5
    )
      return;
    const box = other.collider(0);
    if (!box) return;
    const e = box.halfExtents();
    const radius = e ? Math.hypot(e.x, e.z) : box.radius() || 1;
    s.boom.check(
      pos.x,
      pos.z,
      pos.y + (e ? Math.max(e.y, other.isFixed() ? 1.6 : 0) : radius),
      radius,
    );
  }
  useFrame(({ camera, size }, dt) => {
    // Read the interpolated render transform after Rapier. A pre-step pose
    // jitters at display rates that are not multiples of 60 Hz.
    const delta = Math.min(0.065, dt),
      cam = camera as T.PerspectiveCamera;
    const carrier = root.current.parent!;
    carrier.getWorldPosition(s.anchor);
    carrier.getWorldQuaternion(s.viewRotation);
    s.viewForward.set(0, 0, -1).applyQuaternion(s.viewRotation);
    s.viewForward.y = 0;
    s.viewForward.normalize();
    const heading = Math.atan2(-s.viewForward.x, -s.viewForward.z);
    io.px = s.anchor.x;
    io.pz = s.anchor.z;
    io.yaw = heading;
    shadow.current.position.set(io.px, 0.092, io.pz);
    shadow.current.rotation.y = heading;
    shadow.current.scale.setScalar(1 / Math.max(1, 1 + s.anchor.y * 0.4));
    const portrait = size.width < size.height,
      snap = s.first;
    const k = snap ? 1 : 1 - Math.exp(-delta * (p.reduced ? 12 : 5));
    s.velocity += (Math.abs(io.speed) - s.velocity) * k;
    const yaw =
      heading +
      (io.reading ? 1.35 : !io.started ? 0.86 : io.steering * 0.28) +
      io.cam;
    s.yaw +=
      Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) *
      (snap ? 1 : 1 - Math.exp(-Math.max(2.8, c.slide) * delta));
    const d =
      (io.reading ? 8.35 : c.follow + s.velocity * 0.085) *
      (portrait ? (io.reading ? 1.86 : 1.37) : 1);
    s.distanceView += (d - s.distanceView) * k;
    s.height +=
      ((io.reading ? 1.55 : c.followHeight + s.velocity * 0.04) - s.height) * k;
    s.lead += ((io.reading ? (portrait ? 0 : -1.1) : 1.9) - s.lead) * k;
    s.focusHeight +=
      ((io.reading && portrait ? 2.05 : 0.84) - s.focusHeight) * k;
    s.boom.begin(s.anchor, s.yaw, s.distanceView, s.height);
    for (const station of list) {
      if (!io.reading) s.boom.check(station.x + 3, station.z, 3.27, 0.93);
    }
    // Additional colliders include moving toys, the ramp and custom props.
    world.forEachRigidBody(checkBody);
    camera.position.copy(s.boom.finish(delta, snap));
    s.target.copy(s.anchor).addScaledVector(s.viewForward, s.lead);
    s.target.y += s.focusHeight;
    camera.lookAt(s.target);
    s.first = false;
    if (cam.isPerspectiveCamera) {
      cam.fov = c.followFov + Math.min(9, s.velocity * 0.3);
      cam.updateProjectionMatrix();
    }
    s.impact = Math.max(0, s.impact - delta * 2);
    sparks.current.visible = s.impact > 0;
    if (s.impact) {
      for (let i = 0; i < 16; i++) {
        const o = marks.point;
        o.position.copy(marks.hit);
        o.position.x += Math.cos(54 * i) * (1 - s.impact) * 2;
        o.position.z += Math.sin(54 * i) * (1 - s.impact) * 2;
        o.position.y += s.impact * (1 - s.impact) * ((i % 4) + 3) + 0.22;
        o.scale.setScalar(s.impact);
        o.updateMatrix();
        sparks.current.setMatrixAt(i, o.matrix);
      }
      marks.point.scale.setScalar(1);
      sparks.current.instanceMatrix.needsUpdate = true;
    }
  }, -2);
  return (
    <>
      <RigidBody
        ref={body}
        name="pickup"
        colliders={false}
        ccd
        position={[0, 0.22, 0]}
        angularDamping={2.3}
        linearDamping={c.damping}
      >
        {manifest.colliders
          .slice(0, 3)
          .map(({ size: [x, y, z], offset: [a, b, d], name, massHintKg }) => (
            <CuboidCollider
              key={name}
              name={name}
              args={[z / 2, y / 2, x / 2]}
              position={[-d, b, a]}
              mass={massHintKg}
            />
          ))}
        <group ref={root} rotation-y={-Math.PI / 2}>
          <group ref={frame}>
            <Vehicle world model={p.model} c={c} low={p.low} paint={p.paint} />
          </group>
        </group>
      </RigidBody>
      <mesh ref={shadow}>
        <cylinderGeometry
          args={[1, 1, 0.002, 24]}
          onUpdate={(g) => {
            if (!g.userData.shaped) {
              g.scale(1.24, 1, 2.79);
              g.userData.shaped = true;
            }
          }}
        />
        <meshBasicMaterial
          transparent
          opacity={0.34}
          depthWrite={false}
          color="#181226"
        />
      </mesh>
      <instancedMesh
        ref={skids}
        frustumCulled={false}
        args={[undefined, undefined, 180]}
      >
        <boxGeometry args={[0.23, 0.008, 0.57]} />
        <meshBasicMaterial color="#291c26" transparent opacity={0.5} />
      </instancedMesh>
      <instancedMesh
        ref={sparks}
        frustumCulled={false}
        args={[undefined, undefined, 16]}
      >
        <octahedronGeometry args={[0.074]} />
        <meshBasicMaterial color="#ffae26" toneMapped={false} />
      </instancedMesh>
    </>
  );
}
export default function World(p: SceneProps) {
  return (
    <Physics
      gravity={[0, -p.site.config.gravity, 0]}
      timeStep={1 / 60}
      interpolate
      updatePriority={-5}
      colliders="cuboid"
      paused={p.paused}
    >
      <Park site={p.site} low={p.low} />
      <Imports site={p.site} low={p.low} />
      <Stops site={p.site} />
      <Pilot {...p} />
    </Physics>
  );
}
