import { MathUtils, Vector3 } from "three";

type Point = { x: number; z: number };
type Block = Point & { top: number; radius: number };

// Shared by scenery generation and the camera. Include canopies, not only trunks.
export const forest = Array.from({ length: 48 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 48,
    r = 35 + Math.sin(i * 66) ** 2 * 15;
  const h = 2 + Math.cos(i * 8) ** 2 * 4;
  return {
    x: r * Math.cos(a),
    z: r * Math.sin(a),
    h,
    top: h * 1.465,
    radius: 1.64,
  };
});
export const bushes = Array.from({ length: 60 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 60,
    r = 42 + Math.sin(i * 3) ** 2 * 8;
  return {
    x: r * Math.cos(a),
    z: r * Math.sin(a),
    top: 2.6 + Math.cos(57 * i),
    radius: 0.78,
  };
});
const scenery: Block[] = [...forest, ...bushes];
for (let i = 0; i < 6; i++) {
  const x = i % 2 ? 32 : -32,
    z = ((i % 3) - 1) * 17;
  scenery.push(
    { x, z, top: 5.18, radius: 1.2 },
    { x: x + 1.66, z: z + 1.8, top: 4.85, radius: 2.12 },
  );
}

// Sweep a padded boom along the horizontal view direction. Shorten first,
// then lift over anything close enough to crowd the vehicle.
export class ChaseBoom {
  position = new Vector3();
  private length = 0;
  private lift = 0;
  private limit = 0;
  private height = 0;
  private x = 0;
  private z = 0;
  private dx = 0;
  private dz = 0;
  private y = 0;
  private distance = 0;
  begin(origin: Vector3, yaw: number, dist: number, height: number) {
    this.x = origin.x;
    this.z = origin.z;
    this.y = origin.y;
    this.dx = Math.sin(yaw);
    this.dz = Math.cos(yaw);
    this.distance = this.limit = dist;
    this.height = height;
    for (const o of scenery) this.check(o.x, o.z, o.top, o.radius);
    // Keep the lens within the empty apron before the distant mesas.
    this.limit = Math.min(
      this.limit,
      (55 - Math.sign(this.dx) * this.x) / Math.max(0.001, Math.abs(this.dx)),
      (55 - Math.sign(this.dz) * this.z) / Math.max(0.001, Math.abs(this.dz)),
    );
  }
  check(x: number, z: number, top: number, radius: number) {
    const rx = x - this.x,
      rz = z - this.z;
    const along = rx * this.dx + rz * this.dz;
    if (along <= 0 || along > this.distance + radius + 2) return;
    const side = Math.abs(rx * this.dz - rz * this.dx),
      pad = radius + 0.55;
    if (side >= pad + 1.8) return;
    const entry = along - Math.sqrt(Math.max(0, pad * pad - side * side));
    const line =
      this.y +
      1.25 +
      ((this.height - 1.25) * Math.max(0, entry)) / this.distance;
    const influence =
      (1 - MathUtils.smoothstep(side, pad, pad + 2.5)) *
      MathUtils.smoothstep(top + 0.25 - line, -1, 0) *
      MathUtils.smoothstep(along, 0, 1.6);
    if (influence === 0) return;
    const safe = Math.max(3.4, entry - 0.36);
    this.limit = Math.min(
      this.limit,
      MathUtils.lerp(this.distance, safe, influence),
    );
    if (entry < 4.2)
      this.height = Math.max(
        this.height,
        (top + 0.9 - this.y) *
          influence *
          (1 - MathUtils.smoothstep(entry, 3.4, 4.2)),
      );
  }
  finish(delta: number, snap: boolean) {
    const length = Math.max(3.4, this.limit);
    this.length = snap
      ? length
      : Math.min(length, MathUtils.damp(this.length, length, 3.4, delta));
    const lift = Math.max(
      this.height,
      Math.sqrt(Math.max(0, 32 - this.length ** 2)),
    );
    this.lift = snap
      ? lift
      : Math.max(lift, MathUtils.damp(this.lift, lift, 4, delta));
    return this.position.set(
      this.x + this.dx * this.length,
      this.y + this.lift,
      this.z + this.dz * this.length,
    );
  }
}
