"use client";
import { useEffect, useState, useRef, lazy, Suspense } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  AudioLines,
  VolumeX,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  MoveHorizontal,
  Sun,
  Check,
} from "lucide-react";
import { initial, select, type Site } from "@/lib/defaults";
import { input, reset, heard } from "@/lib/control";
import { motion, AnimatePresence } from "motion/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { soundSystem } from "@/lib/sound";
import Stage from "./Stage";
import "./home.css";
const WorldUI = lazy(() => import("./WorldUI"));
const links = ["Work", "Skills", "About", "Contact"];
export default function Home({ unlocked }: { unlocked?: AudioContext }) {
  const [site, setSite] = useState(initial),
    [phase, setPhase] = useState<"studio" | "world">("studio"),
    [ready, readySet] = useState(false),
    [muted, mute] = useState(!unlocked),
    [menu, setMenu] = useState(false),
    [safe, setSafe] = useState(true),
    [reduced, setReduced] = useState(false),
    [cover, setCover] = useState(false),
    [paint, setPaint] = useState(""),
    [active, setActive] = useState(-1),
    [failure, fail] = useState(false);
  const live = useRef(site.config);
  live.current = site.config;
  useEffect(() => soundSystem(() => live.current, unlocked), [unlocked]);
  const transition = useRef(false),
    deck = useRef<HTMLDivElement>(null),
    home = phase === "studio",
    cfg = site.config,
    cards = select(site, "card");
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(mq.matches);
    change();
    mq.addEventListener("change", change);
    const apply = (s: Site) => {
      setSite(s);
      setSafe(
        localStorage.photosafe
          ? localStorage.photosafe === "true"
          : s.config.safe,
      );
    };
    const message = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === parent &&
        e.data?.preview
      ) {
        apply(e.data.preview);
        setPaint("");
        if (e.data.drive) {
          reset();
          readySet(true);
          setPhase("world");
        }
      }
    };
    window.addEventListener("message", message);
    const context = document.createElement("canvas").getContext("webgl2");
    if (!context) fail(true);
    else context.getExtension("WEBGL_lose_context")?.loseContext();
    fetch("/api/site")
      .then((r) => r.json())
      .then((s) => {
        if (s.config && !location.search.includes("preview")) {
          apply(s);
          if (["?play", "?skills"].includes(location.search)) {
            reset();
            input.goal =
              location.search === "?skills" ? select(s, "project").length : -1;
            readySet(true);
            setCover(true);
            setPhase("world");
          }
        }
      })
      .catch(() => {});
    if (location.search.includes("preview"))
      parent.postMessage({ ready: true }, location.origin);
    const err = () => {
      fail(true);
      setCover(false);
      readySet(true);
    };
    window.addEventListener("scene-error", err);
    return () => {
      mq.removeEventListener("change", change);
      window.removeEventListener("message", message);
      window.removeEventListener("scene-error", err);
    };
  }, []);
  useEffect(() => {
    if (!home || !deck.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ lerp: reduced ? 1 : 0.105, autoRaf: true });
    const t = ScrollTrigger.create({
      trigger: deck.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => {
        input.scroll = s.progress;
        setActive(
          s.progress > 0.01 && s.progress < 0.99
            ? Math.floor(s.progress * cards.length)
            : -1,
        );
      },
    });
    lenis.on("scroll", ScrollTrigger.update);
    return () => {
      t.kill();
      lenis.destroy();
      input.scroll = 0;
    };
  }, [home, cards.length, reduced]);
  function audio(on: boolean) {
    mute(!on);
    localStorage.muted = String(!on);
    heard(on ? "enter" : "mute");
  }
  function drive(goal = -1, tour = false) {
    if (transition.current || failure) return;
    if (muted && localStorage.muted !== "true") audio(true);
    setMenu(false);
    if (!home) {
      input.goal = goal;
      input.tour = tour;
      input.reading = false;
      return;
    }
    transition.current = true;
    setCover(true);
    input.azimuth = -Math.PI / 2 - input.studioYaw;
    setTimeout(
      () => {
        reset();
        input.goal = goal;
        input.tour = tour;
        window.scrollTo(0, 0);
        setPhase("world");
        window.dispatchEvent(new CustomEvent("mile", { detail: "enter" }));
        transition.current = false;
      },
      reduced ? 0 : 530,
    );
  }
  function back() {
    setMenu(false);
    reset();
    input.azimuth = 0;
    input.elevation = 0;
    setCover(false);
    setActive(-1);
    setPhase("studio");
    heard("stop");
  }
  useEffect(() => {
    function k(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.key.toLowerCase() === "m") audio(muted);
      if (e.key === "Escape") {
        setMenu(false);
        if (!home && input.reading) input.reading = false;
      }
    }
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [home, muted]);
  const swatches = Array.from(
    new Set([cfg.paint, "#be3424", "#416e70", "#ede5d4"]),
  );
  const nav = (name: string) =>
    name === "Skills" ? (
      <button key={name} onClick={() => drive(select(site, "project").length)}>
        Skills
      </button>
    ) : (
      <a key={name} href={"/" + name.toLowerCase()}>
        {name}
      </a>
    );
  return (
    <main
      className={"drive " + (home ? "studio" : "world")}
      style={{ "--accent": cfg.accent } as React.CSSProperties}
    >
      <h1 className="sr-only">{cfg.name}</h1>
      {home && (
        <div ref={deck} style={{ height: cards.length * 95 + 100 + "svh" }} />
      )}
      <div className="shell">
        {!failure ? (
          <Stage
            site={site}
            paint={paint || cfg.paint}
            home={home}
            safe={safe || reduced}
            reduced={reduced}
            paused={menu}
            onTruck={() => drive()}
            ready={() => readySet(true)}
            arrived={() => setCover(false)}
          />
        ) : (
          <section className="fallback">
            <h2>{cfg.name}</h2>
            <p>3D needs WebGL 2 on this device.</p>
            <a href="/work">View selected work ↗</a>
          </section>
        )}
        {home && paint && cfg.comic && !reduced && (
          <svg className="zap" key={paint} viewBox="0 0 800 460" aria-hidden>
            <path
              d="M178 284L90 249 119 249 42 204 142 242 122 245Z M578 170L665 95 643 131 735 91 616 157 635 125Z M592 281L750 287 697 294 727 317Z"
              fill={paint}
            />
          </svg>
        )}
        <header className="nav">
          <a href="/" className="brand" aria-label="Omio home">
            <i />
            <strong>OMIO</strong>
          </a>
          <nav>
            {home ? (
              <a className="here" href="/">
                Showroom
              </a>
            ) : (
              <button onClick={back}>Showroom</button>
            )}
            {links.map(nav)}
            <a href="/login" className="sign-link">
              Sign in
            </a>
          </nav>
          <div className="tools">
            <button
              aria-pressed={!muted}
              title="Toggle sound (M)"
              onClick={() => audio(muted)}
            >
              {muted ? <VolumeX size={17} /> : <AudioLines size={17} />}
              <span>Sound {muted ? "off" : "on"}</span>
            </button>
            <button
              className="menu"
              aria-label="Menu"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </header>
        {home && !failure && (
          <>
            <div className="locator">
              <i /> Creative developer <span>/</span> Portfolio
            </div>
            {active >= 0 && cards[active] && (
              <div
                className="fly"
                ref={(el) => {
                  if (el) el.dataset.active = String(active);
                }}
              >
                <AnimatePresence mode="wait">
                  <motion.a
                    href={cards[active].link || "/work"}
                    key={active}
                    transition={{ duration: reduced ? 0 : 0.55 }}
                    initial={{
                      scale: 0.4,
                      x: reduced ? 0 : "40vw",
                      opacity: 0,
                    }}
                    animate={{ scale: 1, x: 0, opacity: 1 }}
                    exit={{ scale: 0.4, x: reduced ? 0 : "-40vw", opacity: 0 }}
                  >
                    {cards[active].image && (
                      <img src={cards[active].image} alt="" />
                    )}
                    <small>
                      0{active + 1} / {cards.length}
                    </small>
                    <h2>{cards[active].title}</h2>
                    <p>{cards[active].description}</p>
                    <ArrowUpRight />
                  </motion.a>
                </AnimatePresence>
              </div>
            )}
            <div className="controls">
              <section className="finish">
                <small>BODY COLOR</small>
                <div>
                  {swatches.map((c) => (
                    <button
                      aria-label={"Paint " + c}
                      aria-pressed={c === (paint || cfg.paint)}
                      key={c}
                      style={{ background: c }}
                      onClick={() => setPaint(c)}
                    >
                      {c === (paint || cfg.paint) && (
                        <Check size={13} strokeWidth={3} />
                      )}
                    </button>
                  ))}
                </div>
              </section>
              <section className="call">
                <button className="action" onClick={() => drive()}>
                  Enter world <ArrowUpRight size={20} />
                </button>
                <small>
                  <MoveHorizontal size={15} /> Drag or click
                </small>
              </section>
              <section className="model">
                <small>
                  01 <span>/</span> SHOWROOM
                </small>
                <div>
                  <button
                    aria-label="Rotate left"
                    onClick={() => (input.azimuth -= 0.7)}
                  >
                    <ChevronLeft />
                  </button>
                  F-100
                  <button
                    aria-label="Rotate right"
                    onClick={() => (input.azimuth += 0.7)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </section>
            </div>
          </>
        )}
        {!home && !failure && (
          <Suspense>
            <WorldUI site={site} back={back} tour={() => drive(0, true)} />
          </Suspense>
        )}
        {cover && (
          <div className="loading curtain">
            <span className="atom" />
          </div>
        )}
        {!ready && !failure && (
          <div className="loading">
            <span className="atom" />
            <small>OMIO &nbsp; / &nbsp; LOADING</small>
          </div>
        )}
        {ready && home && !reduced && (
          <div className="blast">
            <i />
            <b />
          </div>
        )}
        <AnimatePresence>
          {menu && (
            <motion.aside
              className="sheet"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28 }}
            >
              <button onClick={() => setMenu(false)}>
                <ArrowLeft /> Back
              </button>
              {links.map(nav)}
              <a href="/login">Sign in</a>
              <a href="/courses">Courses</a>
              <button onClick={() => drive(0, true)}>
                Auto tour <ArrowUpRight />
              </button>
              <button
                aria-pressed={safe || reduced}
                disabled={reduced}
                onClick={() => {
                  localStorage.photosafe = String(!safe);
                  setSafe(!safe);
                }}
              >
                <Sun size={16} /> Safe effects ·{" "}
                {safe || reduced ? "on" : "off"}
              </button>
              <a href="/privacy">Privacy & analytics</a>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
