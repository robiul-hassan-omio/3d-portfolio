"use client";
import { useState, useEffect } from "react";
export default function Consent() {
  const [ask, show] = useState(false);
  useEffect(() => {
    if (
      location.search.includes("preview") ||
      ["/admin", "/login", "/courses"].includes(location.pathname) ||
      !process.env.NEXT_PUBLIC_SUPABASE_URL
    )
      return;
    let off = false,
      started = false;
    function send(event: string, metric?: string, value?: number) {
      if (off || localStorage.omioConsent !== "yes") return;
      const ua = navigator.userAgent,
        stats = Reflect.get(window, "driveStats");
      const data = {
        id: localStorage.omioId,
        page: location.pathname,
        event,
        metric,
        value,
        device: innerWidth < 780 ? "phone" : "desktop",
        browser: /Firefox/.test(ua)
          ? "Firefox"
          : /Chrome/.test(ua)
            ? "Chrome"
            : /Safari/.test(ua)
              ? "Safari"
              : "Other",
        tier: stats ? (stats.low ? "low" : "high") : undefined,
      };
      navigator.sendBeacon(
        "/api/event",
        new Blob([JSON.stringify(data)], { type: "application/json" }),
      );
    }
    function start() {
      if (started || localStorage.omioConsent !== "yes") return;
      started = true;
      localStorage.omioId ||= crypto.randomUUID();
      send("visit");
      import("web-vitals").then((m) =>
        [m.onLCP, m.onINP, m.onFCP, m.onTTFB, m.onCLS].forEach((fn) =>
          fn((v) => send("vital", v.name, v.value)),
        ),
      );
    }
    function err() {
      send("error");
    }
    function step(e: Event) {
      send((e as CustomEvent<string>).detail);
    }
    const t = setInterval(() => {
      const stats = Reflect.get(window, "driveStats");
      if (stats) send("performance", "fps", stats.fps);
    }, 60000);
    show(!localStorage.omioConsent);
    start();
    window.addEventListener("error", err);
    window.addEventListener("consent", start);
    window.addEventListener("mile", step);
    return () => {
      off = true;
      clearInterval(t);
      window.removeEventListener("error", err);
      window.removeEventListener("consent", start);
      window.removeEventListener("mile", step);
    };
  }, []);
  function choose(v: string) {
    localStorage.omioConsent = v;
    show(false);
    window.dispatchEvent(new Event("consent"));
  }
  return ask ? (
    <div className="usage-choice" role="region" aria-label="Optional analytics">
      <span>Usage analytics?</span>
      <a href="/privacy" className="underline">
        Details
      </a>
      <div className="flex gap-4">
        <button onClick={() => choose("no")}>Decline</button>
        <button className="text-orange-300" onClick={() => choose("yes")}>
          Allow
        </button>
      </div>
    </div>
  ) : null;
}
