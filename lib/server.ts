import "server-only";
import type { Database } from "./database.types";
import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { initial, type Site } from "./defaults";
import { siteSchema } from "./schema";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export function backend() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
type DB = NonNullable<ReturnType<typeof backend>>;
export async function snapshot(
  db: DB,
  version?: number,
  draft = false,
  course = false,
): Promise<Site> {
  let q = db
    .from("drive_versions")
    .select("id, config")
    .order("id", { ascending: false })
    .limit(1);
  if (!draft) q = q.eq("published", true);
  if (version) q = q.eq("id", version);
  const v = await q.maybeSingle();
  if (v.error) throw v.error;
  if (!v.data) return initial;
  const { data, error } = await db
    .from("drive_content")
    .select("data")
    .eq("version_id", v.data.id);
  if (error) throw error;
  const site = siteSchema.parse({
    config: v.data.config,
    items: data.map((r) => r.data),
  });
  if (!draft)
    site.items = site.items.filter(
      (x) => x.visible && (course || x.kind !== "course"),
    );
  return site;
}
export const deny = (error = "Access denied", status = 403) =>
  Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
export function ok(data: unknown) {
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
export function digest(value: string) {
  const salt = process.env.ANALYTICS_SALT || process.env.SUPABASE_SECRET_KEY!;
  return createHmac("sha256", salt).update(value).digest("hex");
}
export function matches(token: string) {
  const expected = process.env.ADMIN_BOOTSTRAP_TOKEN;
  return (
    !!expected &&
    expected.length >= 32 &&
    timingSafeEqual(Buffer.from(digest(token)), Buffer.from(digest(expected)))
  );
}
export async function allow(db: DB, req: Request, kind: string, max = 30) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return false;
  const addr =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-real-ip") ||
    "local";
  const { data } = await db.rpc("drive_allow", {
    p_key: digest(kind + addr),
    p_max: max,
  });
  return data === true;
}
export async function identify(db: DB, req: Request, admin = true) {
  const jwt = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!jwt) return;
  const {
    data: { user },
  } = await db.auth.getUser(jwt);
  if (!user?.email_confirmed_at) return;
  if (!admin) return { id: user.id, role: "visitor" };
  const { data } = await db.auth.getClaims(jwt);
  const claims = data?.claims;
  if (
    claims?.sub !== user.id ||
    claims.aal !== "aal2" ||
    !claims.amr?.some(
      (x) => (typeof x === "string" ? x : x.method) === "password",
    ) ||
    !claims.amr?.some((x) => (typeof x === "string" ? x : x.method) === "totp")
  )
    return;
  const { data: record } = await db
    .from("drive_roles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  return { id: user.id, role: record?.role as "owner" | "editor" | undefined };
}
export const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("bootstrap"),
    token: z.string().min(32).max(300),
  }),
  z.strictObject({
    action: z.literal("read"),
    id: z.number().int().positive().optional(),
  }),
  z.strictObject({
    action: z.literal("save"),
    publish: z.boolean(),
    site: siteSchema,
  }),
  z.strictObject({
    action: z.literal("role"),
    id: z.uuid(),
    role: z.enum(["editor", "remove"]),
  }),
  z.strictObject({ action: z.literal("stats") }),
]);
