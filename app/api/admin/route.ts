import {
  allow,
  backend,
  command,
  deny,
  identify,
  matches,
  ok,
  snapshot,
} from "@/lib/server";
export async function POST(req: Request) {
  const db = backend();
  if (!db) return deny("Supabase is not configured", 503);
  try {
    if (!(await allow(db, req, "admin")))
      return deny("Try again in one minute", 429);
    if (Number(req.headers.get("content-length")) > 900000)
      return deny("Too large", 413);
    const actor = await identify(db, req);
    if (!actor) return deny("Sign in with email, password and TOTP");
    const parsed = command.safeParse(await req.json());
    if (!parsed.success)
      return deny("Invalid input. Check the form fields.", 400);
    const a = parsed.data;
    if (a.action === "bootstrap") {
      if (!(await allow(db, req, "bootstrap", 4)) || !matches(a.token))
        return deny();
      const r = await db.rpc("drive_grant", {
        p_actor: actor.id,
        p_target: actor.id,
        p_role: "owner",
      });
      return r.error ? deny() : ok({ claimed: true });
    }
    if (!actor.role) return deny("A site owner must grant access first.");
    if (a.action === "role") {
      if (actor.role !== "owner") return deny();
      const r = await db.rpc("drive_grant", {
        p_actor: actor.id,
        p_target: a.id,
        p_role: a.role,
      });
      return r.error ? deny() : ok({ saved: true });
    }
    if (a.action === "save") {
      if (a.publish && actor.role !== "owner") return deny();
      const r = await db.rpc("drive_save", {
        p_actor: actor.id,
        p_live: a.publish,
        p_config: a.site.config,
        p_items: a.site.items,
      });
      if (r.error) throw r.error;
      return ok({ id: r.data });
    }
    if (a.action === "stats") {
      const [audit, events, users, roles] = await Promise.all([
        db
          .from("drive_audit")
          .select("*")
          .order("id", { ascending: false })
          .limit(50),
        db
          .from("drive_events")
          .select("created_at,visitor,data")
          .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
          .order("id", { ascending: false })
          .limit(1000),
        actor.role === "owner"
          ? db.auth.admin.listUsers({ perPage: 100 })
          : null,
        db.from("drive_roles").select("id,role"),
      ]);
      return ok({
        audit: audit.data ?? [],
        events: events.data ?? [],
        users:
          users?.data.users.map((u) => ({
            id: u.id,
            email: u.email,
            role: roles.data?.find((r) => r.id === u.id)?.role ?? "visitor",
          })) ?? [],
      });
    }
    const { data } = await db
      .from("drive_versions")
      .select("id,published,created_at")
      .order("id", { ascending: false })
      .limit(50);
    return ok({
      site: await snapshot(db, a.id, true),
      versions: data ?? [],
      role: actor.role,
    });
  } catch {
    return deny("Request failed. Check setup or try again.", 400);
  }
}
