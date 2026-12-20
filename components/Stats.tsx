import Stats from "stats-gl";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
export default function Monitor() {
  const stats = useRef<Stats | null>(null);
  useEffect(() => {
    const s = new Stats();
    stats.current = s;
    const v = document.createElement("div");
    v.style.cssText =
      "position:fixed;z-index:999;left:0;top:56px;background:#000d;padding:6px;color:#9fe;font:11px monospace;pointer-events:none";
    document.body.append(s.dom, v);
    const t = setInterval(() => {
      const r = Reflect.get(window, "driveStats");
      if (r)
        v.textContent =
          r.fps +
          " FPS · " +
          r.calls +
          " draws · " +
          r.triangles +
          " triangles · " +
          r.heapMB +
          " MB JS · " +
          r.textures +
          " textures · " +
          r.dpr +
          " DPR";
    }, 750);
    return () => {
      s.dom.remove();
      v.remove();
      clearInterval(t);
      stats.current = null;
    };
  }, []);
  useFrame(() => stats.current?.update());
  return null;
}
