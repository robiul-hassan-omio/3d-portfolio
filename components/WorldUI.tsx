import { Touch } from "./Touch";
import Guide from "./Guide";
import { stops } from "@/lib/route";
import { select } from "@/lib/defaults";
import type { Site } from "@/lib/defaults";
import { input as io, heard } from "@/lib/control";
import { ArrowLeft, RotateCcw, Route } from "lucide-react";
import { useState, useEffect } from "react";
import "./world.css";
export default function WorldUI({
  site,
  back,
  tour,
}: {
  site: Site;
  back: () => void;
  tour: () => void;
}) {
  const [hud, set] = useState({
    speed: 0,
    zone: -1,
    reading: false,
    tour: false,
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (io.zone < 0) io.jump++;
        else io.reading = !io.reading;
      }
      if (e.code === "KeyR") {
        io.reset++;
        io.goal = -1;
        io.tour = false;
      }
      if (e.code === "KeyH") heard("horn");
      io.keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => io.keys.delete(e.code);
    const stop = () => {
      io.keys.clear();
      io.x = io.y = 0;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", stop);
    const interval = setInterval(() => {
      set((prev) => {
        const speed = Math.round(Math.abs(io.speed) * 3.6);
        return speed === prev.speed &&
          io.reading === prev.reading &&
          prev.tour === io.tour &&
          prev.zone === io.zone
          ? prev
          : { speed, zone: io.zone, reading: io.reading, tour: io.tour };
      });
    }, 125);
    return () => {
      clearInterval(interval);
      stop();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", stop);
    };
  }, []);
  const spot = stops(site)[hud.zone],
    slides = select(site, "slide");
  const slide = slides[hud.zone] || spot;
  return (
    <div className="hud">
      <Touch />
      {site.config.guide && <Guide c={site.config} tour={tour} />}
      {spot &&
        (hud.reading ? (
          <article className="sign">
            {slide.image && <img src={slide.image} alt="" />}
            <small>
              {spot.skills ? "Skills" : "Project 0" + (hud.zone + 1)}
            </small>
            <h2>{slide.title}</h2>
            <p>{slide.description}</p>
            <div>
              {slide.link && (
                <a target="_blank" rel="noreferrer" href={slide.link}>
                  Open ↗
                </a>
              )}
              <button
                onClick={() => {
                  io.tour = false;
                  io.goal = -1;
                  io.reading = false;
                }}
              >
                Drive on →
              </button>
            </div>
          </article>
        ) : (
          <button className="prompt" onClick={() => (io.reading = true)}>
            <kbd>Space</kbd> {spot.title}
          </button>
        ))}
      <div className="trip">
        <button onClick={back}>
          <ArrowLeft size={16} /> Studio
        </button>
        <button
          onClick={() => {
            if (io.tour) {
              io.tour = false;
              io.goal = -1;
              io.reading = false;
            } else tour();
          }}
        >
          <Route size={16} />
          {hud.tour ? "End tour" : "Auto tour"}
        </button>
        <button
          aria-label="Reset"
          onClick={() => {
            io.reset++;
            io.goal = -1;
            io.tour = false;
          }}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <div className="speed">
        <b>{String(hud.speed).padStart(2, "0")}</b> KM/H
      </div>
      <div className="keys">
        {[
          ["WASD", "Drive"],
          ["Shift", "Boost"],
          ["X", "Drift"],
          ["H", "Horn"],
          ["R", "Reset"],
          ["Space", hud.zone < 0 ? "Jump" : "Read"],
        ].map(([key, t]) => (
          <span key={key}>
            <kbd>{key}</kbd>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}
