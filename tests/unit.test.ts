import { ChaseBoom } from "../lib/chase";
import { Vector3 } from "three";
import { checkModel } from "../lib/upload";
import { nearby, stops } from "../lib/route";
import { it, expect } from "vitest";
import { initial, defaults } from "../lib/defaults";
import { siteSchema, configSchema } from "../lib/schema";
import manifest from "../public/f100.manifest.json";
it("round trips defaults", () =>
  expect(siteSchema.parse(initial)).toEqual(initial));
it("bounds the suspension and palette", () => {
  for (const patch of [{ spring: -3 }, { paint: "abc" }, { unknown: 1 }])
    expect(configSchema.safeParse({ ...defaults, ...patch }).success).toBe(
      false,
    );
});
it("does not accept script links", () =>
  expect(
    siteSchema.safeParse({
      ...initial,
      items: [{ ...initial.items[0], link: "javascript:1" }],
    }).success,
  ).toBe(false));
it("retains the model contract", () => {
  expect(manifest.triangles).toBe(23110);
  expect(manifest.colliders).toHaveLength(8);
  expect(manifest.animations.map((a) => a.name)).toContain("Idle_Shake");
});
it("reserves the origin for driving and puts skills last", () => {
  const list = stops(initial);
  expect(nearby({ x: 0, z: 0 }, list, 5)).toBe(-1);
  expect(nearby(list[0], list, 5)).toBe(0);
  expect(list.at(-1)?.skills).toBe(true);
});
it("accepts only self-contained static props with a bounded triangle count", () => {
  const model = (count: number) => {
    const json = Buffer.from(
      JSON.stringify({
        asset: { version: "2.0" },
        accessors: [{ count }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
        nodes: [{ mesh: 0 }],
        buffers: [{ byteLength: 36 }],
      }).padEnd(256, " "),
    );
    const bytes = Buffer.alloc(20 + json.length + 8 + 36);
    bytes.write("glTF");
    bytes.writeUInt32LE(2, 4);
    bytes.writeUInt32LE(bytes.length, 8);
    bytes.writeUInt32LE(json.length, 12);
    bytes.write("JSON", 16);
    json.copy(bytes, 20);
    bytes.writeUInt32LE(36, 276);
    bytes.write("BIN", 280);
    return bytes;
  };
  expect(checkModel(model(3))).toBe(1);
  expect(() => checkModel(model(60000))).toThrow();
  expect(() => checkModel(Buffer.alloc(24))).toThrow();
});
it("pulls the camera ahead of a canopy and eases back out", () => {
  const b = new ChaseBoom(),
    car = new Vector3();
  b.begin(car, 0, 9, 5);
  expect(b.finish(0.016, true).z).toBe(9);
  b.begin(car, 0, 9, 5);
  b.check(0, 7, 8, 1.6);
  const z = b.finish(0.016, false).z;
  expect(z).toBeLessThan(5);
  b.begin(car, 0, 9, 5);
  const next = b.finish(0.016, false).z;
  expect(next).toBeGreaterThan(z);
  expect(next - z).toBeLessThan(0.5);
});
it("keeps the camera above near obstructions and inside the mesa boundary", () => {
  const b = new ChaseBoom();
  b.begin(new Vector3(0, 0, 50), 0, 15, 2);
  b.check(0, 53, 6, 1.5);
  const lens = b.finish(0.016, true);
  expect(lens.y).toBeGreaterThan(6);
  expect(lens.z).toBeLessThan(56);
});
