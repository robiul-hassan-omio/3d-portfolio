import { useState, useEffect, useRef } from "react";
import { input, heard } from "@/lib/control";
import { X, ArrowUpRight } from "lucide-react";
import type { SiteConfig } from "@/lib/defaults";
const words = [
  [
    "Hi, I’m Pip. See those striped pads? Park on one to open a project.",
    "Steer with WASD or the joystick. Shift boosts, H honks, X drifts. R gets you home.",
    "I’ll take the wheel. We’ll stop at every pump, then collect the skills.",
  ],
  [
    "You found Spark! All those pins look suspiciously upright.",
    "Try the ramp. Space jumps outside a pad. On a pad, Space opens the board.",
    "Hang on. We're taking the scenic route to every project.",
  ],
];
export default function Guide({
  c,
  tour,
}: {
  c: SiteConfig;
  tour: () => void;
}) {
  const [open, show] = useState(false),
    [alt, swap] = useState(0),
    [line, setLine] = useState(0),
    [utter, say] = useState(""),
    [frame, set] = useState(0);
  const taps = useRef(0),
    text = words[alt][line];
  useEffect(() => {
    let i = 0;
    const tick = setInterval(() => {
      i++;
      set(
        (open
          ? utter.length < text.length
            ? 8
            : line === 2
              ? 4
              : i % 14 === 0
                ? 2
                : 0
          : Math.abs(input.speed) > 1
            ? 4
            : i % 42 > 28
              ? 6
              : i % 12 === 0
                ? 2
                : 0) +
          (i % 2),
      );
    }, 310);
    return () => clearInterval(tick);
  }, [open, utter, text, line]);
  useEffect(() => {
    if (!open) return;
    let i = 0;
    say("");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      say(text);
      return;
    }
    const t = setInterval(() => {
      say(text.slice(0, ++i));
      if (i % 3 === 1) heard("blip", alt + 0.4);
      if (i >= text.length) clearInterval(t);
    }, 26);
    return () => clearInterval(t);
  }, [text, open, alt]);
  return (
    <aside className="guide">
      {open && (
        <article>
          <button aria-label="Close guide" onClick={() => show(false)}>
            <X size={17} />
          </button>
          <small>{alt ? "SPARK" : "PIP"} / CO-PILOT</small>
          <p>{utter}</p>
          <div>
            <button onClick={() => setLine(line === 1 ? 0 : 1)}>
              Controls
            </button>
            <button
              onClick={() => {
                setLine(2);
                tour();
              }}
            >
              Start tour <ArrowUpRight size={16} />
            </button>
          </div>
        </article>
      )}
      <button
        className="pilot"
        aria-label="Talk to guide"
        onClick={() => {
          show(true);
          setLine(0);
          if (++taps.current % 3 === 0) swap((n) => 1 - n);
        }}
      >
        <i
          style={{
            backgroundImage: 'url("' + (c.sprite || "/pilots.svg") + '")',
            backgroundPosition: -frame * 64 + "px " + -alt * 56 + "px",
          }}
        />
      </button>
    </aside>
  );
}
