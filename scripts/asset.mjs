import { NodeIO } from "@gltf-transform/core";
import { readFileSync, copyFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";
const path = "assets/f100/f100.glb",
  io = new NodeIO();
const { json } = await io.readAsJSON(path);
assert(json.extensionsUsed.includes("EXT_meshopt_compression"));
assert(statSync(path).size <= 1500000);
const manifest = JSON.parse(
  readFileSync("assets/f100/f100.manifest.json", "utf8"),
);
for (const p of manifest.parts)
  assert(json.nodes.some((n) => n.name === p.name));
for (const file of ["f100.glb", "f100.manifest.json"])
  copyFileSync("assets/f100/" + file, "public/" + file);
console.log("Meshopt vehicle retained", manifest.bytes, "bytes");
