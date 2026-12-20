"use client";
import { useEffect, useState, useRef, type ComponentType } from "react";
const loadHome = () => import("@/components/Home");
export default function Page() {
  const [Home, set] = useState<ComponentType<{
      unlocked?: AudioContext;
    }> | null>(null),
    [pending, start] = useState(false),
    [error, fail] = useState(false);
  const unlocked = useRef<AudioContext | undefined>(undefined);
  function enter(gesture: boolean) {
    if (pending) return;
    start(true);
    if (gesture && localStorage.muted !== "true" && window.AudioContext) {
      unlocked.current = new AudioContext();
      unlocked.current.resume().catch(() => {});
    }
    loadHome()
      .then((m) => set(() => m.default))
      .catch(() => fail(true));
  }
  useEffect(() => {
    const mobile = matchMedia("(max-width: 740px)").matches;
    if (mobile && !location.search) return;
    const i = requestAnimationFrame(() =>
      requestAnimationFrame(() => enter(false)),
    );
    return () => cancelAnimationFrame(i);
    // This first-paint decision should run once, even when the viewport is resized.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (Home) return <Home unlocked={unlocked.current} />;
  return (
    <main className="arrival">
      <h1 className="sr-only">ROBIUL HASSAN OMIO</h1>
      <header>
        <b>{"/// OMIO"}</b>
        <a href="/work">Work</a>
        <a href="/about">About</a>
        <a href="/login">Sign in</a>
      </header>
      <small>CREATIVE DEVELOPER &nbsp; / &nbsp; PORTFOLIO</small>
      <button aria-label="Load 3D truck" onClick={() => enter(true)}>
        <picture>
          <source media="(max-width:740px)" srcSet="/arrival.webp" />
          <img
            fetchPriority="high"
            alt="Golden F-100 in the showroom"
            src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="
          />
        </picture>
      </button>
      <button className="join" onClick={() => enter(true)}>
        Enter showroom &nbsp; ↗
      </button>
      <a href="/work" className="light-link">
        Browse without 3D
      </a>
      <div className={"loading " + (pending || error ? "pending" : "")}>
        {error ? (
          <a href="/work">Open selected work ↗</a>
        ) : (
          <span className="atom" />
        )}
      </div>
    </main>
  );
}
