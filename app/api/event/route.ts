import { z } from "zod";
import { allow, backend, deny, digest, ok } from "@/lib/server";
const event = z.strictObject({
  id: z.uuid(),
  page: z.enum(["/", "/about", "/contact", "/courses", "/work", "/privacy"]),
  event: z.enum(["visit", "enter", "zone", "vital", "error", "performance"]),
  metric: z.enum(["LCP", "CLS", "INP", "TTFB", "FCP", "fps"]).optional(),
  value: z.number().min(0).max(100000).optional(),
  device: z.enum(["phone", "desktop"]),
  browser: z.enum(["Chrome", "Firefox", "Safari", "Other"]),
  tier: z.enum(["low", "high"]).optional(),
});
export async function POST(req: Request) {
  const db = backend();
  if (!db) return ok({ stored: false });
  try {
    if (!(await allow(db, req, "event", 100))) return deny("Slow down", 429);
    if (Number(req.headers.get("content-length")) > 1000) return deny();
    const { id, ...data } = event.parse(await req.json());
    const country = z
      .string()
      .regex(/^[A-Z]{2}$/)
      .catch("Other")
      .parse(req.headers.get("x-vercel-ip-country"));
    const { error } = await db
      .from("drive_events")
      .insert({ visitor: digest("visitor-" + id), data: { ...data, country } });
    if (error) throw error;
    return ok({ stored: true });
  } catch {
    return deny("Invalid event", 400);
  }
}
