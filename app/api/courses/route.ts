import { backend, deny, allow, identify, snapshot, ok } from "@/lib/server";
import { select } from "@/lib/defaults";
export async function POST(req: Request) {
  const db = backend();
  if (!db) return deny("Offline", 503);
  try {
    if (!(await allow(db, req, "courses")) || !(await identify(db, req, false)))
      return deny();
    return ok({
      items: select(await snapshot(db, undefined, false, true), "course"),
    });
  } catch {
    return deny();
  }
}
