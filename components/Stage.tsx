import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei/core/PerformanceMonitor.js";
import {
  useState,
  useEffect,
  useRef,
  Suspense,
  lazy,
  Component,
  type ReactNode,
} from "react";
import { useTruck } from "./truck";
import { Studio } from "./Studio";
import type { Site } from "@/lib/defaults";
import { input } from "@/lib/control";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const Monitor = lazy(() => import("./Stats"));
const World = lazy(() => import("./World"));
export type Props = {
  site: Site;
  home: boolean;
  paint: string;
  reduced: boolean;
  safe: boolean;
  paused: boolean;
  onTruck: () => void;
  ready: () => void;
  arrived: () => void;
};
class Catch extends Component<{ children: ReactNode }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(e: Error) {
    console.error(e);
    window.dispatchEvent(new Event("scene-error"));
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}
function Content(p: Props & { low: boolean }) {
  const model = useTruck(),
    { gl, scene } = useThree();
  const stat = useRef({ count: 0, since: 0 });
  useEffect(() => {
    const room = new RoomEnvironment(),
      gen = new T.PMREMGenerator(gl),
      map = gen.fromScene(room, 0.045);
    scene.environment = map.texture;
    scene.environmentIntensity = 0.38;
    gen.dispose();
    room.dispose();
    gl.info.autoReset = false;
    return () => {
      scene.environment = null;
      map.dispose();
      gl.info.autoReset = true;
    };
  }, [gl, scene]);
  useFrame(({ clock }) => {
    const a = stat.current;
    a.count++;
    if (clock.elapsedTime - a.since > 0.7) {
      const info = gl.info;
      const stats = {
        fps: Math.round(a.count / (clock.elapsedTime - a.since)),
        calls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        dpr: gl.getPixelRatio(),
        heapMB: Math.round(
          (Reflect.get(performance, "memory")?.usedJSHeapSize || 0) / 1048576,
        ),
        low: p.low,
        zone: input.zone,
        speed: Math.round(input.speed * 10) / 10,
      };
      Reflect.set(window, "driveStats", stats);
      a.count = 0;
      a.since = clock.elapsedTime;
    }
    gl.info.reset();
  }, -10);
  return model ? (
    <Suspense fallback={null}>
      {p.home ? (
        <Studio {...p} model={model} />
      ) : (
        <World {...p} model={model} />
      )}
    </Suspense>
  ) : null;
}
export type SceneProps = Props & {
  low: boolean;
  model: NonNullable<ReturnType<typeof useTruck>>;
};
export default function Stage(props: Props) {
  const [low, tier] = useState(
      () => innerWidth < 740 || Reflect.get(navigator, "deviceMemory") <= 2,
    ),
    [shown, show] = useState(true),
    [visible, see] = useState(true);
  const el = useRef<HTMLDivElement>(null!);
  const cheap =
    props.site.config.tier === "auto" ? low : props.site.config.tier === "low";
  useEffect(() => {
    const v = () => show(!document.hidden);
    const o = new IntersectionObserver(([e]) => see(e.isIntersecting));
    o.observe(el.current);
    document.addEventListener("visibilitychange", v);
    return () => {
      document.removeEventListener("visibilitychange", v);
      o.disconnect();
    };
  }, []);
  return (
    <div ref={el} style={{ position: "absolute", inset: 0 }}>
      <Catch>
        <Canvas
          frameloop={shown && visible && !props.paused ? "always" : "never"}
          dpr={cheap ? Math.min(1, 850 / innerWidth) : [1, 1.5]}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
          }}
          camera={{ position: [0, 4, 12] }}
          onCreated={({ gl }) => {
            gl.toneMapping = T.ACESFilmicToneMapping;
            gl.toneMappingExposure = 0.93;
            import("detect-gpu")
              .then((m) =>
                m.getGPUTier({
                  glContext: gl.getContext(),
                  benchmarksURL: "/benchmarks",
                }),
              )
              .then((v) => {
                if (v.tier <= 1 && v.type === "BENCHMARK") tier(true);
              })
              .catch(() => {});
          }}
        >
          <PerformanceMonitor
            onDecline={() => tier(true)}
            iterations={4}
            ms={500}
            bounds={() => [28, 50]}
          />
          {location.search.includes("stats") && (
            <Suspense>
              <Monitor />
            </Suspense>
          )}
          <Content {...props} low={cheap} />
        </Canvas>
      </Catch>
    </div>
  );
}
