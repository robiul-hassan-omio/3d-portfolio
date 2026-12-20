import { input, heard } from "@/lib/control";
import { ArrowUp, ChevronsUp, Volume2 } from "lucide-react";
export function Touch() {
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const t = e.currentTarget;
    if (!t.hasPointerCapture(e.pointerId)) return;
    const b = t.getBoundingClientRect(),
      dx = e.clientX - b.left - b.width / 2,
      dy = e.clientY - b.top - b.height / 2,
      d = Math.max(Math.hypot(dx, dy), 40);
    input.x = -dx / d;
    input.y = -dy / d;
    t.style.setProperty("--dx", -input.x * 32 + "px");
    t.style.setProperty("--dy", -input.y * 32 + "px");
  }
  function stop(e: React.PointerEvent<HTMLDivElement>) {
    input.x = input.y = 0;
    e.currentTarget.style.removeProperty("--dx");
    e.currentTarget.style.removeProperty("--dy");
  }
  return (
    <div className="touch">
      <div
        className="stick"
        role="group"
        aria-label="Drive joystick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onLostPointerCapture={stop}
        onPointerCancel={stop}
      >
        <i />
      </div>
      <div className="thumb">
        <button aria-label="Horn" onClick={() => heard("horn")}>
          <Volume2 />
        </button>
        <button
          aria-label="Jump or read"
          onClick={() => {
            if (input.zone >= 0) input.reading = !input.reading;
            else input.jump++;
          }}
        >
          <ArrowUp />
        </button>
        <button
          aria-label="Hold boost"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            input.keys.add("ShiftLeft");
          }}
          onLostPointerCapture={() => input.keys.delete("ShiftLeft")}
        >
          <ChevronsUp />
        </button>
      </div>
    </div>
  );
}
