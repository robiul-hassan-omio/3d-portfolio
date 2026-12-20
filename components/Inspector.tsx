import { Html } from "@react-three/drei/web/Html.js";
import { motion } from "motion/react";
import manifest from "@/public/f100.manifest.json";
export function Inspector() {
  return manifest.parts
    .filter((p) =>
      [
        "wheel_FL",
        "hood",
        "windshield",
        "bed",
        "door_L",
        "headlight_R",
        "tailgate",
      ].includes(p.name),
    )
    .map((x) => (
      <Html
        key={x.name}
        position={[x.pivot[0], x.pivot[1] + 0.42, x.pivot[2]]}
        center
        zIndexRange={[3, 1]}
        style={{ pointerEvents: "none" }}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.72, 1, 0.72] }}
          transition={{ repeat: Infinity, duration: 2.5 }}
          style={{
            color: "#adffda",
            background: "#111725eb",
            borderLeft: "2px solid #7afdc0",
            padding: "5px 9px",
            whiteSpace: "nowrap",
            font: "11px var(--mono)",
          }}
        >
          {x.interactions.label}
        </motion.div>
      </Html>
    ));
}
