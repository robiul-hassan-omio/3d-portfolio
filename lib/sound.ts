import { input as io } from "./control";
import type { SiteConfig } from "./defaults";
export function soundSystem(
  config: () => SiteConfig,
  unlocked?: AudioContext,
  report?: (playing: boolean) => void,
) {
  let ac: AudioContext | undefined,
    main: GainNode,
    bed: GainNode,
    engine: GainNode,
    wind: GainNode,
    gravel: GainNode,
    skid: GainNode,
    road: AudioBuffer,
    track: HTMLAudioElement | undefined;
  const motor: OscillatorNode[] = [];
  let muted = true,
    timer = 0,
    beat = 0,
    next = 0,
    braked = false,
    theme = "";
  function gain(v: number, dest: AudioNode) {
    const g = ac!.createGain();
    g.gain.value = v;
    g.connect(dest);
    return g;
  }
  function pitch(
    start: number,
    end: number,
    len: number,
    v: number,
    type: OscillatorType = "sine",
    delay = 0,
    dest: AudioNode = main,
    pan = 0,
  ) {
    const a = ac!,
      t = a.currentTime + delay,
      o = a.createOscillator(),
      p = a.createStereoPanner();
    p.pan.value = pan;
    p.connect(dest);
    const env = gain(0, p);
    o.type = type;
    o.frequency.setValueAtTime(start, t);
    o.frequency.exponentialRampToValueAtTime(end, t + len);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(v, t + Math.min(0.035, len * 0.15));
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(env);
    o.start(t);
    o.stop(t + len + 0.05);
    o.onended = () => {
      env.disconnect();
      p.disconnect();
      o.disconnect();
    };
  }
  function air(filter: number, len = 0, amount = 0) {
    const a = ac!,
      noise = a.createBufferSource(),
      lp = a.createBiquadFilter(),
      env = gain(amount, main);
    noise.buffer = road;
    noise.loop = true;
    lp.type = "lowpass";
    lp.frequency.value = filter;
    noise.connect(lp);
    lp.connect(env);
    noise.start();
    if (len) {
      env.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + len);
      noise.stop(a.currentTime + len);
      noise.onended = () => {
        noise.disconnect();
        lp.disconnect();
        env.disconnect();
      };
    }
    return env;
  }
  function tick() {
    if (!ac || ac.state !== "running" || muted || document.hidden) return;
    const a = ac,
      c = config(),
      now = a.currentTime,
      spd = Math.abs(io.speed),
      rpm = 42 + Math.min(52, spd * 4.9) + (spd % 7) * 4;
    const load = io.y !== 0 || io.keys.has("KeyW") || io.keys.has("ArrowUp");
    main.gain.setTargetAtTime(c.volume, now, 0.055);
    bed.gain.setTargetAtTime(c.music, now, 0.35);
    engine.gain.setTargetAtTime(
      io.started ? c.engine * (load ? 0.34 : 0.2) : 0,
      now,
      0.1,
    );
    motor.forEach((o, i) =>
      o.frequency.setTargetAtTime(
        rpm * [1, 2.017, 3.002][i] + Math.sin(now * 12) * 1.7,
        now,
        0.1,
      ),
    );
    wind.gain.setTargetAtTime(Math.min(0.26, spd * 0.009), now, 0.15);
    gravel.gain.setTargetAtTime(
      Math.min(0.19, spd * 0.008) *
        (Math.abs(io.px) > 6 &&
        Math.abs(io.pz) > 6 &&
        Math.abs(Math.hypot(io.px, io.pz) - 23) > 6
          ? 1
          : 0.06),
      now,
      0.12,
    );
    skid.gain.setTargetAtTime(
      spd > 3 &&
        (io.keys.has("KeyX") || (Math.abs(io.steering) > 0.21 && spd > 9))
        ? 0.041
        : 0,
      now,
      0.07,
    );
    const brake =
      spd > 4 && (io.keys.has("KeyS") || io.keys.has("ArrowDown") || io.y < 0);
    if (brake && !braked) pitch(435, 186, 0.5, 0.04, "triangle");
    braked = brake;
    if (c.musicFile !== theme) {
      theme = c.musicFile;
      track?.pause();
      track = undefined;
      if (theme) {
        track = new Audio(theme);
        track.loop = true;
        track.volume = c.music * c.volume;
        track.play().catch(() => {
          track = undefined;
        });
      }
    }
    if (track) {
      track.volume = c.music * c.volume;
      return;
    }
    if (now > next) {
      const root = [146.83, 110, 130.81, 98][Math.floor(beat / 4) % 4];
      if (beat % 4 === 0) {
        pitch(root, root, 5, 0.34, "sine", 0, bed);
        pitch(root * 1.5, root * 1.5, 4.2, 0.18, "sine", 0.38, bed);
      }
      if (beat % 3 !== 2) {
        const freq = root * [2, 3, 4, 2.5, 3, 2, 4.5, 4][beat % 8];
        pitch(freq, freq, 2.7, 0.15, "sine", 0.05, bed, 0.25 * Math.cos(beat));
      }
      next = now + 1.11;
      beat++;
    }
  }
  function syncPlayback() {
    report?.(!!ac && ac.state === "running" && !muted && !document.hidden);
    tick();
  }
  function start() {
    if (!window.AudioContext) return;
    if (!ac) {
      ac = unlocked ?? new AudioContext();
      ac.onstatechange = syncPlayback;
      main = gain(0, ac.destination);
      bed = gain(0.1, main);
      engine = gain(0, main);
      road = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const samples = road.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      for (let i = 0; i < 3; i++) {
        const o = ac.createOscillator();
        o.type = i ? "triangle" : "sine";
        o.frequency.value = 45 * (i + 1);
        o.connect(gain(0.64 / (1 + i), engine));
        o.start();
        motor.push(o);
      }
      wind = air(650);
      gravel = air(2300);
      skid = gain(0, main);
      const squeal = ac.createOscillator();
      squeal.frequency.value = 840;
      squeal.type = "triangle";
      squeal.connect(skid);
      squeal.start();
      timer = window.setInterval(tick, 50);
    }
    muted = false;
    if (!document.hidden) {
      if (ac.state !== "running") void ac.resume().catch(() => {});
      track?.play().catch(() => {});
    }
    syncPlayback();
  }
  function receive(e: Event) {
    const { sound, value: v } = (e as CustomEvent).detail;
    if (sound === "enter") {
      start();
      return;
    }
    if (!ac) return;
    if (sound === "mute") {
      muted = true;
      report?.(false);
      track?.pause();
      ac.suspend().catch(() => {});
      return;
    }
    if (muted) return;
    if (sound === "horn") {
      pitch(310, 298, 0.44, 0.24, "triangle");
      pitch(390, 383, 0.48, 0.16, "triangle");
    }
    if (sound === "blip") pitch(590 + v * 140, 402, 0.064, 0.038);
    if (sound === "land" || sound === "jump") {
      pitch(124, sound === "land" ? 46 : 282, 0.29, 0.21);
      air(720, 0.18, 0.34);
    }
    if (sound === "whistle") {
      pitch(560, 1550, 0.19, 0.1);
      pitch(1500, 400, 0.4, 0.085, "sine", 0.13);
    }
    if (sound === "start") {
      for (let i = 0; i < 4; i++)
        pitch(91, 53, 0.15, 0.22, "triangle", i * 0.11);
      pitch(46, 180, 0.64, 0.22, "triangle", 0.34);
      pitch(178, 54, 0.78, 0.18, "triangle", 0.83);
      air(470, 0.76, 0.22);
    }
    if (sound === "crash") {
      pitch(123, 37, 0.49, 0.36 * v);
      air(700 + v * 1800, 0.18 + 0.6 * v, v * 0.8);
      if (v > 0.42) pitch(210, 56, 0.28, 0.18, "triangle", 0.07);
      if (v > 0.74)
        for (let i = 0; i < 10; i++)
          pitch(
            1640 + i * 206,
            980 + i * 179,
            0.33,
            0.023,
            "sine",
            i * 0.027,
            main,
            Math.sin(i) * 0.68,
          );
    }
  }
  function visible() {
    if (document.hidden) {
      ac?.suspend();
      track?.pause();
    } else if (!muted) {
      ac?.resume();
      track?.play().catch(() => {});
    }
  }
  // Some browsers suspend Web Audio until a trusted input. Only resume
  // after loading has requested music and the user hasn't muted it.
  function resumeOnGesture(e: Event) {
    if (!ac || muted || ac.state === "running" || document.hidden) return;
    if (e.target instanceof Element && e.target.closest("[data-audio-toggle]"))
      return;
    if (e instanceof KeyboardEvent && e.key.toLowerCase() === "m") return;
    start();
  }
  const gestures = ["pointerdown", "pointerup", "keydown", "touchend", "click"];
  gestures.forEach((k) => window.addEventListener(k, resumeOnGesture, true));
  window.addEventListener("sound", receive);
  document.addEventListener("visibilitychange", visible);
  return () => {
    window.removeEventListener("sound", receive);
    document.removeEventListener("visibilitychange", visible);
    gestures.forEach((k) =>
      window.removeEventListener(k, resumeOnGesture, true),
    );
    if (ac) ac.onstatechange = null;
    clearInterval(timer);
    track?.pause();
    if (ac?.state !== "closed") void ac?.close();
  };
}
