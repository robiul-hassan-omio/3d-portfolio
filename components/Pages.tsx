"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowUpRight, ArrowLeft, ArrowRight, Copy, Check } from "lucide-react";
import { initial, select } from "@/lib/defaults";
import "./pages.css";
function Synth() {
  const audio = useRef<AudioContext | null>(null);
  const [note, on] = useState(-1);
  useEffect(
    () => () => {
      audio.current?.close();
    },
    [],
  );
  function play(i: number) {
    const a = (audio.current ??= new AudioContext());
    a.resume();
    const now = a.currentTime;
    const o = a.createOscillator(),
      g = a.createGain();
    o.frequency.value = 220 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][i] / 12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    o.connect(g);
    g.connect(a.destination);
    o.start();
    o.stop(now + 2);
    on(i);
  }
  return (
    <div className="synth">
      {Array.from({ length: 8 }, (_, i) => (
        <button
          key={i}
          data-on={i === note}
          style={{ height: 40 + Math.sin((i + 2) * 2) * 14 + i * 6 + "%" }}
          onClick={() => play(i)}
        >
          {["A", "C", "D", "E", "G", "A", "C", "D"][i]}
        </button>
      ))}
    </div>
  );
}
export default function Pages({ page }: { page: string }) {
  const [site, set] = useState(initial),
    [done, finish] = useState(""),
    [consent, choice] = useState(""),
    [brief, write] = useState("");
  useEffect(() => {
    fetch("/api/site")
      .then((r) => r.json())
      .then(set)
      .catch(() => {});
    choice(localStorage.omioConsent || "unset");
  }, []);
  const { config: c } = site;
  async function copy() {
    try {
      await navigator.clipboard.writeText(brief);
      finish("Copied to clipboard");
    } catch {
      finish("Select the text and copy it manually.");
    }
  }
  const work = select(site, "project");
  return (
    <main className={"pages " + page}>
      <header>
        <a href="/" className="word">
          <i /> OMIO
        </a>
        <nav>
          {["work", "about", "contact", "courses"].map((name) => (
            <a
              key={name}
              aria-current={name === page ? "page" : undefined}
              href={"/" + name}
            >
              {name}
            </a>
          ))}
        </nav>
      </header>
      <a href="/" className="return">
        <ArrowLeft size={14} /> Back to showroom
      </a>
      {page === "work" && (
        <>
          <h1>
            Selected work<span>.</span>
          </h1>
          <div className="featurelist">
            {work.map((it, i) => (
              <article key={it.id}>
                <section>
                  <small>
                    0{i + 1} / {["3D", "SOUND", "INTERACTIVE"][i] || "PROJECT"}
                  </small>
                  <h2>{it.title}</h2>
                  <p>{it.description}</p>
                  {it.link ? (
                    <a href={it.link}>
                      View project <ArrowUpRight />
                    </a>
                  ) : i === 0 ? (
                    <a href="/garage/index.html">
                      Inspect truck <ArrowUpRight />
                    </a>
                  ) : i === 2 ? (
                    <a href="/?play">
                      Start engine <ArrowUpRight />
                    </a>
                  ) : i === 1 ? (
                    <small>Tap the notes to play ↗</small>
                  ) : null}
                </section>
                {it.image ? (
                  <img alt={it.title} src={it.image} />
                ) : i === 1 ? (
                  <Synth />
                ) : (
                  <img
                    alt={it.title}
                    src={i === 0 ? "/truck.webp" : "/park.webp"}
                  />
                )}
              </article>
            ))}
          </div>
        </>
      )}
      {page === "about" && (
        <>
          <h1>
            About me<span>.</span>
          </h1>
          <div className="bio">
            <section>
              <h2>{c.name}</h2>
              <p>{c.bio}</p>
              <a href="/contact">
                Get in touch <ArrowRight />
              </a>
            </section>
            <div className="stack">
              {select(site, "skill").map((i, n) => (
                <a
                  key={i.id}
                  style={{ animationDelay: n * 0.08 + "s" }}
                  href="/?skills"
                >
                  {i.title} <ArrowUpRight size={18} />
                </a>
              ))}
            </div>
          </div>
        </>
      )}
      {page === "contact" && (
        <>
          <h1>
            Let’s talk<span>.</span>
          </h1>
          <div className="bio">
            <section>
              <h2>Project idea?</h2>
              <p>
                Write down what you want to build, who it’s for and when you’d
                like it ready.
              </p>
              {c.email ? (
                <a href={"mailto:" + c.email}>{c.email} ↗</a>
              ) : (
                <p className="offline">
                  Contact email pending. Drafts stay on your device.
                </p>
              )}
            </section>
            <div className="compose">
              <label htmlFor="brief">Your project brief</label>
              <textarea
                id="brief"
                value={brief}
                onChange={(e) => {
                  write(e.target.value);
                  finish("");
                }}
                placeholder="I’d like to build…"
                maxLength={1600}
              />
              <div>
                <button onClick={copy} disabled={!brief}>
                  {done ? <Check /> : <Copy />} Copy brief
                </button>
                {c.email && (
                  <a
                    href={
                      "mailto:" +
                      c.email +
                      "?subject=Project%20brief&body=" +
                      encodeURIComponent(brief)
                    }
                  >
                    Open email <ArrowUpRight />
                  </a>
                )}
              </div>
              <output>{done}</output>
            </div>
          </div>
        </>
      )}
      {page === "privacy" && (
        <>
          <h1>
            Privacy<span>.</span>
          </h1>
          <section className="policy">
            <h2>Optional analytics</h2>
            <p>
              With permission, the portfolio sends page and feature counts,
              browser family, device class, country, rendering tier and
              performance readings. A random browser identifier is hashed on the
              server. No email or message text goes into these events. The
              hosting service processes request addresses. Rate limits use a
              short-lived keyed digest.
            </p>
            <p>
              Sound and safety choices are kept on this device. Supabase stores
              sign-in sessions for courses and administration. You can browse
              and drive without an account.
            </p>
            <p>Current choice · {consent}</p>
            <div>
              {["yes", "no"].map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    localStorage.omioConsent = k;
                    if (k === "no") localStorage.removeItem("omioId");
                    choice(k);
                    location.reload();
                  }}
                >
                  {k === "yes" ? "Allow analytics" : "Decline analytics"}
                </button>
              ))}
            </div>
          </section>
        </>
      )}
      <footer>
        <a href="/privacy">Privacy</a>
        <a href="/about">About</a>
        <a href="/contact">Contact ↗</a>
      </footer>
    </main>
  );
}
