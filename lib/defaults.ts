const n = (
  group: string,
  value: number,
  min: number,
  max: number,
  step = 0.01,
) => ({ group, value, min, max, step });
const s = (group: string, value: string, options?: string[]) => ({
  group,
  value,
  options,
});
const b = (group: string, value: boolean) => ({ group, value });
export const fields = {
  name: s("Title", "ROBIUL HASSAN OMIO"),
  typeface: s("Title", "Anton", ["Anton", "Barlow Condensed"]),
  titleSize: n("Title", 0.91, 0.42, 1.1),
  titleColor: s("Title", "#fff9ef"),
  gradient: s("Title", "#88929f"),
  outline: n("Title", 0.5, 0, 4, 0.1),
  glow: n("Title", 0.34, 0, 1),
  distance: n("Title", 3.7, 3.1, 7),
  height: n("Title", 0.645, 0.42, 0.84),
  opacity: n("Title", 1, 0, 1),
  parallax: n("Title", 0.09, 0, 0.25),
  visible: b("Title", true),
  reveal: n("Title", 0.85, 0, 3),
  paint: s("Studio", "#df9410"),
  floor: s("Studio", "#101217"),
  environment: s("Studio", "#131924"),
  lamp: s("Studio", "#ffbd61"),
  key: n("Studio", 2.25, 0, 12, 0.1),
  rim: n("Studio", 3.35, 0, 15, 0.1),
  lightAngle: n("Studio", 0.78, 0, 3.14),
  headlights: n("Studio", 4, 0, 9),
  spin: n("Studio", 0.037, 0, 0.6, 0.005),
  angle: n("Camera", 0.91, -3.14, 3.14),
  elevation: n("Camera", 0.225, 0.08, 0.68),
  framing: n("Camera", 9.35, 6.5, 14),
  slide: n("Camera", 5, 1, 12, 0.1),
  follow: n("Camera", 9, 5, 18),
  followHeight: n("Camera", 5, 2, 12),
  followFov: n("Camera", 47, 26, 85, 1),
  power: n("Driving", 3400, 400, 7000, 50),
  boost: n("Driving", 1.85, 1, 3),
  damping: n("Driving", 0.35, 0.05, 2),
  grip: n("Driving", 2.7, 0.5, 8, 0.1),
  spring: n("Driving", 32, 12, 70, 1),
  steer: n("Driving", 0.48, 0.2, 0.8),
  jump: n("Driving", 5.8, 3, 10),
  limit: n("Driving", 27, 10, 48, 1),
  gravity: n("Driving", 12, 6, 20, 0.5),
  sky: s("World", "#ffd69f"),
  sand: s("World", "#df9362"),
  accent: s("World", "#ff622b"),
  radius: n("World", 5, 3.5, 7, 0.1),
  propScale: n("World", 1, 0.4, 2),
  tourPause: n("World", 5, 3, 20, 0.5),
  tier: s("Effects", "auto", ["auto", "low", "high"]),
  flashes: b("Effects", true),
  safe: b("Effects", true),
  comic: b("Effects", true),
  smoke: n("Effects", 18, 0, 23, 1),
  flare: n("Effects", 0.75, 0, 2),
  reflection: n("Effects", 0.5, 0, 0.65),
  particles: n("Effects", 120, 0, 300, 1),
  parts: b("Effects", false),
  music: n("Audio", 0.22, 0, 1),
  volume: n("Audio", 0.6, 0, 1),
  engine: n("Audio", 0.45, 0, 1),
  musicFile: s("Audio", ""),
  sprite: s("Guide", ""),
  guide: b("Guide", true),
  email: s("Profile", ""),
  bio: s(
    "Profile",
    "I’m Robiul Hassan Omio. I build interactive websites, working across design, code and real-time 3D.",
  ),
};
export type SiteConfig = {
  [K in keyof typeof fields]: (typeof fields)[K]["value"];
};
export const defaults = Object.fromEntries(
  Object.entries(fields).map(([k, f]) => [k, f.value]),
) as SiteConfig;
export const kinds = [
  "project",
  "skill",
  "card",
  "slide",
  "prop",
  "model",
  "media",
  "course",
] as const;
export type Item = {
  id: string;
  kind: (typeof kinds)[number];
  title: string;
  description: string;
  link: string;
  image: string;
  position: number;
  visible: boolean;
};
export type Site = { config: SiteConfig; items: Item[] };
export function item(
  kind: Item["kind"],
  title: string,
  description: string,
  position: number,
): Item {
  return {
    id: kind + "-" + position,
    kind,
    title,
    description,
    position,
    visible: true,
    link: "",
    image: "",
  };
}
export const projects = [
  [
    "Harvest Gold",
    "A vintage pickup in a real-time studio. Blender, Three.js and meshopt.",
  ],
  ["Signal Garden", "An audiovisual sketchbook where every shape has a voice."],
  ["Dune Circuit", "A small physics playground built for the browser."],
];
export const initial: Site = {
  config: defaults,
  items: [
    ...projects.map(([t, d], i) => item("project", t, d, i)),
    ...[
      "JavaScript",
      "React",
      "Next.js",
      "Python",
      "HTML",
      "CSS",
      "Blender",
    ].map((t, i) => item("skill", t, "", i)),
    ...["Design in motion", "Building for the web", "A world in miniature"].map(
      (t, i) => item("card", t, projects[i][1], i),
    ),
  ],
};
export const select = (site: Site, kind: Item["kind"]) =>
  site.items
    .filter((x) => x.kind === kind && x.visible)
    .sort((a, b) => a.position - b.position);
