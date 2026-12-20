import { z } from "zod";
const glb = z.object({
  asset: z.object({ version: z.literal("2.0") }),
  accessors: z.array(
    z.object({ count: z.number().int().positive().max(90000) }),
  ),
  meshes: z
    .array(
      z.object({
        primitives: z.array(
          z.object({
            mode: z.literal(4).optional(),
            indices: z.number().int().optional(),
            attributes: z.object({ POSITION: z.number().int() }),
          }),
        ),
      }),
    )
    .min(1)
    .max(50),
  nodes: z
    .array(
      z.object({
        mesh: z.number().int().nonnegative().optional(),
        children: z.array(z.number().int()).optional(),
      }),
    )
    .max(100),
  images: z.array(z.never()).optional(),
  buffers: z
    .array(
      z.object({
        uri: z.never().optional(),
        byteLength: z.number().positive().max(4000000),
      }),
    )
    .length(1),
  extensionsUsed: z.array(z.never()).optional(),
  animations: z.array(z.never()).optional(),
  skins: z.array(z.never()).optional(),
});
export function checkModel(bytes: Buffer) {
  if (
    bytes.length > 1500000 ||
    bytes.readUInt32LE(0) !== 0x46546c67 ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length ||
    bytes.readUInt32LE(16) !== 0x4e4f534a
  )
    throw Error("Invalid GLB");
  const header = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  if (/"(uri|extensions|sparse|targets)"\s*:/.test(JSON.stringify(header)))
    throw Error("Static local meshes only");
  const d = glb.parse(header);
  let count = 0;
  const parent = new Set<number>();
  for (const [i, node] of d.nodes.entries()) {
    for (const child of node.children || []) {
      if (child <= i || !d.nodes[child] || parent.has(child))
        throw Error("Invalid hierarchy");
      parent.add(child);
    }
    if (node.mesh !== undefined)
      for (const p of d.meshes[node.mesh].primitives)
        count += d.accessors[p.indices ?? p.attributes.POSITION].count / 3;
  }
  if (count < 1 || count > 15000 || !Number.isInteger(count))
    throw Error("Triangle budget");
  return count;
}
