import { allow, backend, deny, identify, ok } from "@/lib/server";
import { checkModel } from "@/lib/upload";
import sharp from "sharp";
import { z } from "zod";
export async function POST(req: Request) {
  const db = backend();
  if (!db) return deny("Unavailable", 503);
  try {
    if (!(await allow(db, req, "upload", 10))) return deny("Slow down", 429);
    const actor = await identify(db, req);
    if (!actor?.role) return deny();
    if (
      !Number(req.headers.get("content-length")) ||
      Number(req.headers.get("content-length")) > 4000000
    )
      return deny("4 MB limit", 413);
    const type = z
      .enum([
        "image/jpeg",
        "image/png",
        "image/webp",
        "model/gltf-binary",
        "audio/mpeg",
      ])
      .parse(req.headers.get("content-type"));
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > 4000000) return deny("Too large", 413);
    let ext = "webp",
      mime: string = "image/webp",
      body: Buffer;
    if (type.startsWith("image/")) {
      const im = sharp(bytes, { limitInputPixels: 16000000 });
      const meta = await im.metadata();
      if ("image/" + meta.format !== type) throw Error();
      body = await im
        .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer();
    } else {
      mime = type;
      body = bytes;
      if (type === "model/gltf-binary") {
        checkModel(bytes);
        ext = "glb";
      } else {
        if (
          bytes.toString("ascii", 0, 3) !== "ID3" &&
          !(bytes[0] === 255 && (bytes[1] & 224) === 224)
        )
          throw Error();
        ext = "mp3";
      }
    }
    const path = crypto.randomUUID() + "." + ext,
      bucket = db.storage.from("drive-media");
    const { error } = await bucket.upload(path, body, {
      contentType: mime,
      upsert: false,
    });
    if (error) throw error;
    await db
      .from("drive_audit")
      .insert({ actor: actor.id, action: "Uploaded " + path });
    return ok({ url: bucket.getPublicUrl(path).data.publicUrl });
  } catch {
    return deny(
      "Invalid asset or bucket. Use JPEG, PNG, WebP, MP3 or a simple static GLB.",
      400,
    );
  }
}
