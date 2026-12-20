import { useState, useEffect } from "react";
import { api } from "@/lib/auth";
type Data = {
  events: {
    created_at: string;
    visitor: string;
    data: Record<string, string | number>;
  }[];
  users: { email: string; role: string; id: string }[];
  audit: { action: string; created_at: string }[];
};
const colors = [
  "#fc7c47",
  "#7ebfb8",
  "#ffcf64",
  "#ba9df6",
  "#6389e2",
  "#f097a2",
];
export function Insights({ team, local }: { team: boolean; local: boolean }) {
  const [d, set] = useState<Data>({ events: [], users: [], audit: [] }),
    [error, msg] = useState("");
  useEffect(() => {
    if (local) return;
    const get = () =>
      api<Data>({ action: "stats" })
        .then(set)
        .catch((e) => msg(e.message));
    get();
    const t = setInterval(get, 45000);
    return () => clearInterval(t);
  }, [local]);
  const visits = d.events.filter((e) => e.data.event === "visit");
  const days = Array.from(
    { length: 14 },
    (_, i) =>
      visits.filter(
        (e) =>
          Math.floor((Date.now() - Date.parse(e.created_at)) / 86400000) ===
          13 - i,
      ).length,
  );
  const live = new Set(
    d.events
      .filter((e) => Date.now() - Date.parse(e.created_at) < 300000)
      .map((e) => e.visitor),
  ).size;
  return (
    <div>
      {error}
      {local && <p>Connect Supabase to see live data.</p>}
      {team ? (
        <>
          {d.users.map((u) => (
            <div key={u.id} className="revision">
              {u.email} · {u.role}
              {u.role !== "owner" && (
                <button
                  onClick={async () => {
                    try {
                      await api({
                        action: "role",
                        role: u.role === "editor" ? "remove" : "editor",
                        id: u.id,
                      });
                      set(await api<Data>({ action: "stats" }));
                    } catch (e) {
                      msg((e as Error).message);
                    }
                  }}
                >
                  {u.role === "editor" ? "Remove access" : "Make editor"}
                </button>
              )}
            </div>
          ))}
          <h3>Activity</h3>
          {d.audit.map((a, i) => (
            <p key={i}>
              {a.action} · {new Date(a.created_at).toLocaleString()}
            </p>
          ))}
        </>
      ) : (
        <>
          <h3>{live} active · last 5 minutes</h3>
          <p>{visits.length} views · latest 1,000 events / 30 days</p>
          <div className="chart">
            {days.map((n, i) => (
              <i
                title={String(n)}
                style={{ height: 1 + (n / Math.max(1, ...days)) * 63 }}
                key={i}
              />
            ))}
          </div>
          {["country", "device", "browser", "page", "tier", "event"].map(
            (k) => {
              const counts: Record<string, number> = {};
              for (const e of k === "tier" || k === "event"
                ? d.events
                : visits) {
                const label = e.data[k];
                if (label) counts[label] = (counts[label] || 0) + 1;
              }
              const entries = Object.entries(counts)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 6),
                sum = entries.reduce((a, [, n]) => a + n, 0);
              let p = 0;
              const gradient = entries
                .map(
                  ([, n], i) =>
                    colors[i] + " " + p + "% " + (p += (n / sum) * 100) + "%",
                )
                .join(",");
              return (
                <div key={k}>
                  <h3>{k === "event" ? "Funnel & errors" : k}</h3>
                  <div className="line">
                    <div
                      className="pie"
                      style={{
                        background: gradient
                          ? "conic-gradient(" + gradient + ")"
                          : "#383942",
                      }}
                    />
                    <div>
                      {entries.map(([v, n], i) => (
                        <p key={v} style={{ color: colors[i] }}>
                          {v} · {n}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              );
            },
          )}
          <h3>Web Vitals and FPS · average</h3>
          {["LCP", "CLS", "INP", "FCP", "TTFB", "fps"].map((m) => {
            const values = d.events.filter((e) => e.data.metric === m);
            return (
              <div key={m}>
                {m} ·{" "}
                {values.length
                  ? (
                      values.reduce((a, b) => a + Number(b.data.value), 0) /
                      values.length
                    ).toFixed(2)
                  : "—"}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
