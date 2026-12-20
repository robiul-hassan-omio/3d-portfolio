import { writeFileSync } from "node:fs";
const rect = (x, y, w, h, c) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  c +
  '"/>';
let body = "";
for (let a = 0; a < 2; a++)
  for (let i = 0; i < 10; i++) {
    const t = i % 2,
      sleep = i === 6 || i === 7,
      walk = i === 4 || i === 5,
      talk = i >= 8,
      blink = i === 2 || i === 3;
    const ink = a ? "#843d24" : "#10101c",
      trim = a ? "#ffcd77" : "#ff733e",
      eye = a ? "#fff4c2" : "#fdf7dd";
    const y = sleep ? 7 : walk ? t : 0;
    body += '<g transform="translate(' + i * 32 + " " + a * 28 + ')">';
    body +=
      rect(3, 17 + t, 3, 6 - t, ink) +
      rect(1, 14 + t, 3, 5, ink) +
      rect(1, 13 + t, 2, 2, trim) +
      rect(5, 20, 10, 4, ink);
    body += rect(8, 13 + (sleep ? 4 : 0), 16, sleep ? 8 : 12, ink);
    for (let j = 0; j < 2; j++) {
      const x = 10 + j * 12;
      body +=
        rect(x, 3 + y, 3, 8, ink) +
        rect(x + 1, 2 + y, 1, 2, ink) +
        rect(x - 1, 6 + y, 6, 4, ink) +
        rect(x + 1, 5 + y, 1, 3, trim);
    }
    body +=
      rect(8, 9 + y, 20, 8, ink) +
      rect(10, 8 + y, 16, 11, ink) +
      rect(12, 18 + y, 12, 2, ink);
    if (!sleep) {
      body += rect(12, 19 + y, 12, 2, trim) + rect(18, 20 + y, 2, 2, "#ffe880");
      body +=
        rect(9 + (walk ? t : 0), 24, 5, walk ? (t ? 1 : 3) : 2, ink) +
        rect(19 - (walk ? t : 0), 24, 5, walk ? (t ? 3 : 1) : 2, ink);
    }
    for (const x of [11, 21]) {
      body += rect(x, 13 + y, 4, blink || sleep ? 1 : walk ? 3 : 2, eye);
      if (a) body += rect(x + 1, 11 + y + (t && talk ? 1 : 0), 3, 1, trim);
    }
    body += rect(17, 15 + y, 2, 1, trim);
    if (talk && t) body += rect(16, 16, 4, 2, eye);
    if (sleep)
      body +=
        rect(26, 7 - t, 3, 1, eye) +
        rect(27, 8 - t, 1, 1, eye) +
        rect(26, 9 - t, 3, 1, eye);
    if (a)
      body += rect(13, 6 + y, 9, 3, "#fff0a4") + rect(17, 2 + y, 2, 6, trim);
    body += "</g>";
  }
writeFileSync(
  "public/pilots.svg",
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="56" shape-rendering="crispEdges">' +
    body +
    "</svg>",
);
