"use client";
import { useState, useEffect, useRef } from "react";
import { api, client } from "@/lib/auth";
import {
  initial,
  defaults,
  item,
  kinds,
  fields,
  type Site,
  type Item,
  type SiteConfig,
} from "@/lib/defaults";
import { siteSchema } from "@/lib/schema";
import { Button } from "@/components/ui/button";
import { Insights } from "./insights";
import "./panel.css";

type Version = { id: number; created_at: string; published: boolean };
type Access = { site: Site; versions: Version[]; role: string };
const local = { site: initial, versions: [], role: "sandbox" };
const groups = [...new Set(Object.values(fields).map((f) => f.group))];
const label = (s: string) =>
  s
    .replace(/[A-Z]/g, (x) => " " + x.toLowerCase())
    .replace(/^./, (x) => x.toUpperCase());
export default function Admin() {
  const [data, set] = useState<Access | null>(null),
    [error, msg] = useState(""),
    [qr, show] = useState(""),
    [factor, challenge] = useState(""),
    [busy, wait] = useState(false);
  const sandbox =
    !client &&
    ["localhost", "127.0.0.1"].includes(
      typeof location === "undefined" ? "" : location.hostname,
    );
  const [mounted, mount] = useState(false),
    [open, allowSetup] = useState(false),
    [joining, join] = useState(false),
    [verified, verifiedMfa] = useState(false);
  useEffect(() => {
    mount(true);
    if (!client) return;
    fetch("/api/admin/setup", { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => allowSetup(res.open === true))
      .catch(() => allowSetup(false));
  }, []);
  function resetAuth() {
    join(false);
    challenge("");
    show("");
    verifiedMfa(false);
    msg("");
  }
  useEffect(() => {
    if (!data || data.role === "sandbox" || !client) return;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        set(null);
        resetAuth();
      }
    });
    let timer: ReturnType<typeof setTimeout>;
    function activity() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        set(null);
        resetAuth();
        void client?.auth.signOut({ scope: "local" });
        msg("Locked after 15 minutes of inactivity. Sign in again.");
      }, 900000);
    }
    activity();
    const ev = ["pointerdown", "keydown", "wheel"];
    ev.forEach((k) => window.addEventListener(k, activity));
    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
      ev.forEach((k) => window.removeEventListener(k, activity));
    };
  }, [data]);
  async function auth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client) return;
    const form = new FormData(e.currentTarget);
    const val = (k: string) => String(form.get(k) || "");
    wait(true);
    msg("");
    try {
      if (joining) {
        const r = await client.auth.signUp({
          email: val("email").trim(),
          password: val("password"),
          options: { emailRedirectTo: location.origin + "/admin" },
        });
        if (r.error) throw r.error;
        join(false);
        msg(
          "Confirm your email, then sign in here. You’ll need your authenticator and the private owner setup key.",
        );
        return;
      }
      if (!factor) {
        const result = await client.auth.signInWithPassword({
          email: val("email"),
          password: val("password"),
        });
        if (result.error) throw result.error;
        const list = await client.auth.mfa.listFactors();
        if (list.error) throw list.error;
        const found = list.data.totp[0];
        if (found) challenge(found.id);
        else {
          const enrollment = await client.auth.mfa.enroll({
            factorType: "totp",
          });
          if (enrollment.error) throw enrollment.error;
          show(enrollment.data.totp.qr_code);
          challenge(enrollment.data.id);
        }
      } else {
        if (!verified) {
          const r = await client.auth.mfa.challengeAndVerify({
            factorId: factor,
            code: val("code"),
          });
          if (r.error) throw r.error;
          verifiedMfa(true);
          show("");
        }
        if (val("token")) {
          await api({ action: "bootstrap", token: val("token").trim() });
          allowSetup(false);
        }
        set(await api<Access>({ action: "read" }));
      }
    } catch (e) {
      msg((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return data ? (
    <Panel
      start={data}
      close={() => {
        void client?.auth.signOut({ scope: "local" });
        set(null);
        resetAuth();
      }}
    />
  ) : (
    <main className="panel login">
      <form onSubmit={auth}>
        <a href="/">↖ OMIO / STUDIO</a>
        <h1>
          {joining
            ? "Create first admin"
            : factor
              ? "Verify access"
              : "Admin sign in"}
        </h1>
        {client ? (
          <>
            {!factor ? (
              <>
                <p>
                  {joining
                    ? "Confirm your email, then enroll an authenticator. Only the holder of the private setup key can claim the dashboard."
                    : "Use your admin email, password and authenticator."}
                </p>
                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="username"
                    required
                    name="email"
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    minLength={joining ? 12 : 1}
                    autoComplete={joining ? "new-password" : "current-password"}
                    required
                  />
                </label>
              </>
            ) : (
              <>
                {qr && (
                  <>
                    <p>Scan in your authenticator.</p>
                    <img
                      src={qr}
                      alt="Authenticator enrollment QR"
                      width="185"
                    />
                  </>
                )}
                {!verified && (
                  <label>
                    Six-digit authenticator code
                    <input
                      name="code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      required
                    />
                  </label>
                )}
                {open && (
                  <details open>
                    <summary>Claim the first owner account</summary>
                    <p>
                      For initial setup only. Enter the private owner key saved
                      during deployment.
                    </p>
                    <input
                      aria-label="One-time bootstrap token"
                      type="password"
                      name="token"
                      autoComplete="off"
                      minLength={32}
                      maxLength={300}
                      placeholder="Private owner setup key"
                    />
                  </details>
                )}
              </>
            )}
            <Button disabled={busy}>
              {busy
                ? "Working…"
                : joining
                  ? "Create account"
                  : factor
                    ? "Verify and open dashboard"
                    : "Continue"}
            </Button>
            {!factor && open && (
              <button
                className="access-link"
                type="button"
                disabled={busy}
                onClick={() => {
                  join(!joining);
                  msg("");
                }}
              >
                {joining ? "Back to sign in" : "Set up the first admin"}
              </button>
            )}
            {factor && (
              <button
                type="button"
                className="access-link"
                disabled={busy}
                onClick={() => {
                  resetAuth();
                  void client?.auth.signOut({ scope: "local" });
                }}
              >
                Use another account
              </button>
            )}
            <a href="/login">Member sign in ↗</a>
          </>
        ) : (
          <>
            <p>Admin access is offline until the database is connected.</p>
            {mounted && sandbox && (
              <Button type="button" onClick={() => set(local)}>
                Try local editor
              </Button>
            )}
          </>
        )}
        <p role="status">{error}</p>
      </form>
    </main>
  );
}
function Panel({ start, close }: { start: Access; close: () => void }) {
  const [site, change] = useState(start.site),
    [tab, setTab] = useState("Title"),
    [q, query] = useState(""),
    [index, open] = useState(0),
    [notice, msg] = useState(""),
    [versions, setVersions] = useState(start.versions),
    [third, swap] = useState(false);
  const undo = useRef<Site[]>([]),
    redo = useRef<Site[]>([]),
    frame = useRef<HTMLIFrameElement>(null),
    cfg = site.config,
    active = site.items[index],
    localOnly = start.role === "sandbox",
    file = useRef<HTMLInputElement>(null);
  function update(next: Site) {
    undo.current = [...undo.current.slice(-39), site];
    redo.current = [];
    change(next);
    msg("Unsaved");
  }
  function prop(key: keyof SiteConfig, value: unknown) {
    update({ ...site, config: { ...cfg, [key]: value } });
  }
  function patch(patch: Partial<Item>) {
    update({
      ...site,
      items: site.items.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    });
  }
  function history(from: Site[], to: Site[]) {
    const next = from.pop();
    if (next) {
      to.push(site);
      change(next);
      msg("Unsaved");
    }
  }
  useEffect(() => {
    function preview() {
      frame.current?.contentWindow?.postMessage(
        { preview: site, drive: third },
        location.origin,
      );
    }
    const ready = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.ready) preview();
    };
    const t = setTimeout(preview, 120);
    window.addEventListener("message", ready);
    return () => {
      clearTimeout(t);
      window.removeEventListener("message", ready);
    };
  }, [site, third]);
  async function run(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (e) {
      msg((e as Error).message.slice(0, 180));
    }
  }
  function save(publish: boolean) {
    run(async () => {
      const value = siteSchema.parse(site);
      if (localOnly) {
        sessionStorage.omioDraft = JSON.stringify(value);
        msg("Draft saved in this tab");
        return;
      }
      const r = await api<{ id: number }>({
        action: "save",
        publish,
        site: value,
      });
      setVersions((await api<Access>({ action: "read" })).versions);
      msg((publish ? "Published " : "Saved ") + r.id);
    });
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(site, null, 2)], { type: "application/json" }),
    );
    a.download = "omio.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 300);
  }
  return (
    <div className="panel editor">
      <header>
        <a href="/">◩ &nbsp; OMIO / Studio</a>
        <small>
          {localOnly ? "Local sandbox · no server access" : start.role}
        </small>
        <output>{notice}</output>
        <Button variant="outline" onClick={() => save(false)}>
          Save draft
        </Button>
        <Button disabled={start.role !== "owner"} onClick={() => save(true)}>
          Publish
        </Button>
        <Button variant="ghost" onClick={close}>
          Exit
        </Button>
      </header>
      <nav>
        {[...groups, "Content", "History", "Insights", "Team"].map((g) => (
          <button
            key={g}
            aria-pressed={tab === g}
            onClick={() => {
              setTab(g);
              query("");
            }}
          >
            {g}
          </button>
        ))}
      </nav>
      <section className="options">
        <h2>{tab}</h2>
        {!["History", "Insights", "Team"].includes(tab) && (
          <input
            placeholder="Search settings or content"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        )}
        {groups.includes(tab) && (
          <>
            <div className="line">
              <button
                onClick={() => {
                  const config = { ...cfg };
                  for (const k of Object.keys(fields) as (keyof SiteConfig)[])
                    if (fields[k].group === tab)
                      Object.assign(config, { [k]: defaults[k] });
                  update({ ...site, config });
                }}
              >
                Reset group
              </button>
              <button onClick={() => update({ ...site, config: defaults })}>
                Reset all settings
              </button>
            </div>
            {(Object.keys(fields) as (keyof SiteConfig)[])
              .filter((k) =>
                q
                  ? label(k).toLowerCase().includes(q.toLowerCase())
                  : fields[k].group === tab,
              )
              .map((k) => {
                const f = fields[k],
                  v = cfg[k];
                return (
                  <div className="setting" key={k}>
                    <div className="line">
                      <label htmlFor={k}>
                        {label(k)} {typeof v === "number" && v}
                      </label>
                      <button
                        aria-label={"Reset " + k}
                        onClick={() => prop(k, defaults[k])}
                      >
                        ↺
                      </button>
                    </div>
                    {"min" in f ? (
                      <input
                        type="range"
                        id={k}
                        min={f.min}
                        max={f.max}
                        step={f.step}
                        value={String(v)}
                        onChange={(e) => prop(k, +e.target.value)}
                      />
                    ) : typeof v === "boolean" ? (
                      <input
                        type="checkbox"
                        id={k}
                        checked={v}
                        onChange={(e) => prop(k, e.target.checked)}
                      />
                    ) : "options" in f && f.options ? (
                      <select
                        id={k}
                        value={String(v)}
                        onChange={(e) => prop(k, e.target.value)}
                      >
                        {f.options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={
                          String(defaults[k]).startsWith("#") ? "color" : "text"
                        }
                        value={String(v)}
                        id={k}
                        onChange={(e) => prop(k, e.target.value)}
                      />
                    )}
                  </div>
                );
              })}
          </>
        )}
        {tab === "Content" && (
          <>
            <div className="line">
              <Button
                onClick={() => {
                  const fresh = item(
                    "project",
                    "New project",
                    "",
                    site.items.length,
                  );
                  fresh.id = crypto.randomUUID();
                  open(site.items.length);
                  update({ ...site, items: [...site.items, fresh] });
                  query("");
                }}
              >
                Add item
              </Button>
              <button
                onClick={() =>
                  update({
                    ...site,
                    items: site.items.map((v) =>
                      v.title.toLowerCase().includes(q.toLowerCase())
                        ? { ...v, visible: false }
                        : v,
                    ),
                  })
                }
              >
                Hide results
              </button>
            </div>
            <select
              size={4}
              aria-label="Content"
              value={index}
              onChange={(e) => open(+e.target.value)}
            >
              {site.items.map(
                (v, i) =>
                  v.title.toLowerCase().includes(q.toLowerCase()) && (
                    <option key={v.id} value={i}>
                      {v.visible ? "" : "○ "}
                      {v.kind} · {v.title}
                    </option>
                  ),
              )}
            </select>
            {active && (
              <>
                <label>
                  Type
                  <select
                    value={active.kind}
                    onChange={(e) =>
                      patch({ kind: e.target.value as Item["kind"] })
                    }
                  >
                    {kinds.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {(
                  ["title", "description", "link", "image", "position"] as const
                ).map((k) => (
                  <label key={k}>
                    {label(k)}
                    <input
                      type={k === "position" ? "number" : "text"}
                      value={active[k]}
                      onChange={(e) =>
                        patch({
                          [k]:
                            k === "position" ? +e.target.value : e.target.value,
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Visible
                  <input
                    type="checkbox"
                    checked={active.visible}
                    onChange={(e) => patch({ visible: e.target.checked })}
                  />
                </label>
                <label>
                  Upload media
                  <input
                    type="file"
                    disabled={localOnly}
                    accept=".glb,.webp,.png,.jpg,.jpeg,.mp3"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        run(async () => {
                          const { url } = await api<{ url: string }>(f);
                          patch(
                            /\.(mp3|glb)$/i.test(f.name)
                              ? { link: url }
                              : { image: url },
                          );
                        });
                    }}
                  />
                </label>
                <Button
                  variant="outline"
                  onClick={() => {
                    update({
                      ...site,
                      items: site.items.filter((_, i) => i !== index),
                    });
                    open(0);
                  }}
                >
                  Remove item
                </Button>
              </>
            )}
          </>
        )}
        {tab === "History" &&
          (localOnly ? (
            <Button
              onClick={() =>
                run(async () => {
                  update(
                    siteSchema.parse(
                      JSON.parse(sessionStorage.omioDraft || "null"),
                    ),
                  );
                })
              }
            >
              Restore local draft
            </Button>
          ) : (
            versions.map((v) => (
              <button
                className="revision"
                key={v.id}
                onClick={() =>
                  run(async () =>
                    update(
                      (await api<Access>({ action: "read", id: v.id })).site,
                    ),
                  )
                }
              >
                #{v.id} {v.published ? "Live snapshot" : "Draft"} ·{" "}
                {new Date(v.created_at).toLocaleString()}
              </button>
            ))
          ))}
        {["Insights", "Team"].includes(tab) && (
          <Insights team={tab === "Team"} local={localOnly} />
        )}
      </section>
      <section className="preview">
        <div className="line">
          {["Undo", "Redo", "Export", "Import", third ? "Studio" : "Drive"].map(
            (t, i) => (
              <button
                key={t}
                onClick={() =>
                  [
                    () => history(undo.current, redo.current),
                    () => history(redo.current, undo.current),
                    download,
                    () => file.current?.click(),
                    () => swap(!third),
                  ][i]()
                }
              >
                {t}
              </button>
            ),
          )}
          <input
            ref={file}
            hidden
            type="file"
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f)
                run(async () =>
                  update(siteSchema.parse(JSON.parse(await f.text()))),
                );
            }}
          />
        </div>
        <iframe
          title="Live site"
          ref={frame}
          src={third ? "/?preview&drive" : "/?preview"}
        />
        <p>
          Camera · {cfg.angle} rad / {cfg.elevation} elevation / {cfg.follow} m
          follow
        </p>
      </section>
    </div>
  );
}
