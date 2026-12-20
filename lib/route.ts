import { select, type Site } from "./defaults";
export function stops(site: Site) {
  const items = select(site, "project");
  const points = [
    ...items,
    {
      id: "tools",
      title: "Skill drop",
      description: select(site, "skill")
        .map((i) => i.title)
        .join(" · "),
      image: "",
      link: "",
    },
  ];
  return points.map((item, i) => {
    const a = (i * 2 * Math.PI) / points.length;
    return {
      ...item,
      x: Math.sin(a) * 23,
      z: -Math.cos(a) * 23,
      skills: i === items.length,
    };
  });
}
export function nearby(
  p: { x: number; z: number },
  list: { x: number; z: number }[],
  r: number,
) {
  return list.findIndex((t) => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < r * r);
}
