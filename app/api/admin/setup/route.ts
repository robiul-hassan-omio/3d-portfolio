import { backend, ok, deny } from "@/lib/server";

export const dynamic = "force-dynamic";
export async function GET() {
  const db = backend();
  if (!db || (process.env.ADMIN_BOOTSTRAP_TOKEN?.length ?? 0) < 32)
    return ok({ open: false });
  try {
    const { data, error } = await db
      .from("drive_bootstrap")
      .select("singleton")
      .limit(1);
    if (error) return deny("Owner setup unavailable", 503);
    return ok({ open: data.length === 0 });
  } catch {
    return deny("Owner setup unavailable", 503);
  }
}
