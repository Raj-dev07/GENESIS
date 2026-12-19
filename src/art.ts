import { hash, palette, type Land } from "./world";
export function canvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
export function chunk(
  land: Land,
  n: number,
  x: number,
  y: number,
  season: number,
) {
  const g = canvas(256),
    { tiles, ore } = land;
  for (let j = 0; j < 256; j++) {
    const p = x + (j % 16) + (y + (j >> 4)) * n,
      t = tiles[p],
      a = (j % 16) * 16,
      b = (j >> 4) * 16,
      r = hash(p);
    g.fillStyle =
      (t === 6 || t === 8 || t === 7) && season === 3
        ? "#c3deda"
        : t === 6 && season === 2
          ? "#c9ba58"
          : palette[t];
    g.fillRect(a, b, 16, 16);
    g.fillStyle = r < 0.5 ? "#2d17340b" : "#fff9ad10";
    g.fillRect(a, b, 16, 16);
    for (let k = 1; k <= 9; k++) {
      g.fillStyle = k % 2 ? "#ffffff27" : "#2821381e";
      g.fillRect(
        (a + hash(k + p * 13) * 13) | 0,
        (b + hash(k + p * 9) * 16) | 0,
        t < 5 ? 3 : 2,
        1,
      );
    }
    if (t >= 5 && t < 15 && season !== 3) {
      for (const d of [1, -1, n, -n]) {
        const other = tiles[p + d];
        if (other === undefined || other === t || other < 5 || other >= 15)
          continue;
        g.fillStyle = palette[other] + "88";
        for (let i = 0; i < 16; i += 2) {
          const v = 1 + Math.floor(3 * hash(p + d + i));
          if (Math.abs(d) === 1)
            g.fillRect(a + (d === 1 ? 16 - v : 0), b + i, v, 2);
          else g.fillRect(a + i, b + (d === n ? 16 - v : 0), 2, v);
        }
      }
    }
    if (t < 5) {
      for (const d of [-1, 1, n, -n])
        if (tiles[p + d] >= 5) {
          g.fillStyle = "#84e5d9";
          g.fillRect(
            a + (d === 1 ? 13 : 0),
            b + (d === n ? 13 : 0),
            Math.abs(d) === 1 ? 3 : 16,
            Math.abs(d) === 1 ? 16 : 3,
          );
          g.fillStyle = "#e2ffef";
          g.fillRect(
            a + (d === 1 ? 15 : 0),
            b + (d === n ? 15 : 0),
            Math.abs(d) === 1 ? 1 : 16,
            Math.abs(d) === 1 ? 16 : 1,
          );
        }
    }
    if (t === 8 || t === 6) {
      for (let k = 0; k < 5; k++) {
        const u = a + ((hash(p * 77 + k) * 14) | 0),
          v = b + ((hash(p * 29 + k) * 13) | 0);
        g.fillStyle = season === 3 ? "#f4ffff59" : "#588f374f";
        g.fillRect(u, v, 1, 2);
        g.fillRect(u + 1, v + 1, 1, 1);
        if (t === 8 && k < 2) {
          g.fillStyle = "#ffe698";
          g.fillRect(u, v, 2, 1);
        }
      }
    }
    if (t === 15) {
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? "#83544333" : "#ffdd9b55";
        g.fillRect(
          a + ((hash(p * 4 + k) * 12) | 0),
          b + ((hash(p * 9 + k) * 14) | 0),
          3,
          2,
        );
      }
    }
    if (t === 16)
      for (let k = 1; k < 16; k += 4) {
        g.fillStyle = "#523632";
        g.fillRect(a, b + k, 16, 1);
        g.fillStyle = "#ffed8d";
        g.fillRect(a + 1, b + k + 1, 13, 1);
      }
    const route = land.routes[p];
    if (route && t >= 15) {
      g.save();
      g.translate(a + 8, b + 8);
      if (land.routes[p + n] || land.routes[p - n]) g.rotate(Math.PI / 2);
      if (route & 1) {
        g.fillStyle = "#575666";
        g.fillRect(-8, -6, 16, 12);
        g.fillStyle = "#ffda8b";
        g.fillRect(-8, -1, 6, 2);
        g.fillRect(2, -1, 5, 2);
      }
      if (route & 2) {
        g.fillStyle = "#543d35";
        for (let i = -8; i < 8; i += 4) g.fillRect(i, -5, 2, 10);
        g.fillStyle = "#cdc5ae";
        g.fillRect(-8, -4, 16, 1);
        g.fillRect(-8, 3, 16, 1);
      }
      g.restore();
    }
    if (ore[p] && t >= 5 && t < 15) {
      g.fillStyle = "#464156";
      g.fillRect(a + 5, b + 7, 6, 4);
      g.fillStyle = ["", "#b6b0af", "#d98d63", "#242138", "#ffdf49", "#4d275d"][
        ore[p]
      ];
      g.fillRect(a + 6, b + 6, 3, 3);
    }
  }
  return g.canvas;
}
export function atlas() {
  const g = canvas(512),
    ids: Record<string, number> = {};
  function asset(s: string) {
    const i = Object.keys(ids).length;
    ids[s] = i;
    g.setTransform(1, 0, 0, 1, (i % 16) * 32, (i >> 4) * 32);
  }
  function rect(c: string, x: number, y: number, w = 1, h = 1) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function blob(c: string, x: number, y: number, w: number, h: number) {
    for (let j = -h; j <= h; j++) {
      let l = Math.round(Math.sqrt(1 - (j / (h + 0.3)) ** 2) * w);
      rect(c, x - l, y + j, 1 + l * 2);
    }
  }
  const ink = "#28223b",
    cream = "#ffedb0",
    brown = "#71412d";
  asset("shade");
  blob("#21283d64", 16, 16, 14, 6);
  asset("white");
  rect("#fff", 0, 0, 32, 32);
  for (let i = 0; i < 4; i++) {
    asset("tree" + i);
    let [a, b, c, d] = [
      ["#144448", "#216847", "#50a53d", "#94cf45"],
      ["#123648", "#165655", "#218365", "#68b648"],
      ["#6a3334", "#ba4c2a", "#ef8930", "#ffcc54"],
      ["#35516a", "#437786", "#97c4ca", "#ebf8fd"],
    ][i];
    rect(ink, 13, 18, 6, 12);
    rect(brown, 14, 18, 3, 11);
    rect("#e09448", 14, 24, 1, 4);
    for (let k = 0; k < 4; k++) {
      const x = [16, 10, 21, 15][k],
        y = [18, 16, 15, 9][k],
        w = k === 0 ? 11 : 7;
      blob(a, x, y, w, 7);
      blob(b, x, y - 1, w - 1, 6);
      blob(c, x - 1, y - 3, w - 2, 4);
      for (let j = 0; j < 10; j++)
        rect(d, x - 5 + hash(j + 5 * k) * 8, y - 6 + hash(j * 7 + k) * 4, 2);
    }
  }
  for (let i = 0; i < 3; i++) {
    asset("pine" + i);
    rect(ink, 14, 15, 4, 15);
    rect(brown, 15, 19, 2, 10);
    for (let j = 0; j < 3; j++) {
      const base = 23 - j * 6;
      for (let h = 0; h < 11; h++) {
        const w = Math.max(0, Math.floor((10 - h) * (1 - j * 0.18)));
        rect("#123e46", 16 - w, base - h, 2 * w + 1, 2);
        rect(["#196956", "#995027", "#75a2b6"][i], 16 - w, base - h, w + 3);
        if (h % 3 === 0)
          rect(
            ["#55a849", "#e4a12d", "#f0f8ff"][i],
            16 - w,
            base - h,
            Math.max(1, w - 1),
          );
      }
    }
  }
  asset("grass");
  for (let j = 0; j < 7; j++) {
    let x = 5 + j * 3,
      y = 10 + hash(j) * 12;
    rect("#558239", x, y, 2, 4);
    rect("#def678", x - 1, y, 2, 2);
    if (j % 3 === 0) rect(cream, x, y - 2, 3, 2);
  }
  for (let k = 0; k < 3; k++) {
    asset("peak" + k);
    for (let j = 0; j < 26; j++) {
      const w = Math.floor(j * 0.55 + hash(j) * 2),
        x = 15 + Math.round(Math.sin(j * 0.5)),
        snow = k === 2 || j < 8;
      const rock = k === 1 ? "#7d3632" : snow ? "#e5f3ff" : "#aca4aa";
      rect("#49455f", x - w, j + 3, 2 * w + 1);
      rect(rock, x - w + 1, j + 3, w + 1);
      rect(
        k === 1 ? "#4e2d3d" : snow ? "#98b0c8" : "#625e75",
        x + 1,
        j + 3,
        Math.max(0, w - 1),
      );
      if (j > 4) {
        rect(
          k === 1 ? "#ff621e" : j < 12 ? "#f2fcff" : "#d0c7bd",
          x - w * 0.5,
          j + 3,
          1 + (j % 3),
        );
        rect("#33365588", x + w * 0.5, j + 3, 1 + (j % 2));
      }
    }
  }
  for (let k = 0; k < 9; k++)
    for (let i = 0; i < 12; i++) {
      asset("house" + k + "-" + i);
      const roof =
          i === 10
            ? "#328691"
            : i === 11
              ? "#c79439"
              : [
                  "#bd8038",
                  "#b26139",
                  "#996455",
                  "#397388",
                  "#cb4d28",
                  "#693948",
                  "#3e799d",
                  "#22508e",
                  "#6a57d4",
                ][k],
        h = i === 8 ? 22 : 14;
      if (i === 1) {
        rect("#75492b", 2, 6, 28, 24);
        for (let j = 0; j < 5; j++) {
          rect("#bb892c", 3, 7 + j * 4, 26, 3);
          rect("#ffe064", 4, 7 + j * 4, 23, 1);
        }
        continue;
      }
      rect(ink, 4, 29 - h, 24, h + 1);
      rect(k > 4 ? "#b5c5cd" : cream, 5, 30 - h, 22, h - 2);
      rect("#29244157", 19, 30 - h, 8, h - 2);
      for (let a = 7; a < 26; a += 6)
        for (let j = 31 - h; j < 25; j += 6) {
          rect(ink, a, j, 4, 5);
          rect(k > 5 ? "#5edadc" : "#ffb545", a + 1, j + 1, 2, 3);
        }
      rect(ink, 14, 23, 5, 7);
      rect(brown, 15, 24, 3, 5);
      if (k < 5 && i !== 8) {
        rect(ink, 21, 6, 4, 8);
        rect("#b05739", 22, 6, 2, 7);
        for (let j = 0; j < 10; j++) {
          const w = j + 4;
          rect(ink, 15 - w, 7 + j, w * 2 + 3);
          rect(roof, 16 - w, 7 + j, w * 2 + 1);
          rect("#ffb050", 16 - w, 7 + j, 2);
          rect("#50172974", 17 + w / 2, 7 + j, w >> 1);
          if (j % 3 === 1) rect("#ffea952e", 17 - w, 7 + j, w * 2 - 1);
        }
      } else {
        rect(ink, 3, 26 - h, 26, 5);
        rect(roof, 4, 26 - h, 24, 3);
        rect("#ffffff86", 4, 26 - h, 24);
      }
      if (i === 10) {
        rect(ink, 6, 19, 3, 10);
        rect(ink, 23, 19, 3, 10);
      }
      if (i === 11) {
        rect("#fff4ce", 3, 16, 26, 2);
        rect(brown, 13, 18, 2, 9);
      }
      if (i === 4) {
        rect("#da3033", 14, 9, 3, 9);
        rect("#da3033", 11, 12, 9, 3);
      }
      if (i === 2)
        for (let x = 4; x < 27; x += 4)
          rect(x % 8 ? cream : "#bf3432", x, 16, 4, 4);
      if (i === 5 || i === 7) {
        rect(ink, 22, 1, 5, 12);
        rect("#cd6950", 23, 2, 3, 10);
      }
      if (i === 3 || i === 6 || i === 9) {
        rect(ink, 14, 1, 2, 8);
        rect("#43e2da", 16, 1, 7, 4);
      }
    }
  for (let i = 10; i < 20; i++) {
    asset("facility" + i);
    const paint = [
      "#d2753a",
      "#49ced3",
      "#539877",
      "#71c044",
      "#feb840",
      "#cb4448",
      "#4f9be6",
      "#f2eecc",
      "#aa74eb",
      "#fa737d",
    ][i - 10];
    if (i === 13) {
      blob("#46863a", 16, 22, 14, 8);
      rect("#f7d486", 13, 18, 4, 12);
      blob("#4bcdeb", 21, 23, 6, 3);
      rect(brown, 7, 14, 3, 11);
      blob("#205338", 9, 11, 7, 8);
      blob("#83df61", 8, 9, 5, 5);
      continue;
    }
    rect(ink, 2, 13, 28, 17);
    rect("#8fa6b9", 3, 14, 26, 14);
    rect(paint, 2, 11, 28, 5);
    rect(cream, 3, 11, 25, 1);
    for (let x = 5; x < 28; x += 5) {
      rect(ink, x, 18, 4, 6);
      rect("#62c7dd", x, 19, 3, 3);
    }
    rect(ink, 13, 24, 6, 6);
    if (i < 13) {
      for (let x = 6; x < 25; x += 10) {
        rect(ink, x, 3, 7, 11);
        rect(paint, x + 1, 4, 5, 9);
        rect(cream, x + 1, 6, 5, 2);
      }
    } else {
      rect(ink, 14, 1, 3, 11);
      rect(paint, 15, 1, 9, 5);
      rect(cream, 16, 2, 4, 1);
    }
  }
  for (let i = 1; i <= 8; i++) {
    asset("ride" + i);
    const paint = [
      "",
      cream,
      "#da4c3c",
      "#4bcdec",
      "#ffbe3f",
      "#69b57c",
      "#f6954c",
      "#3b75db",
      "#fcfaf5",
    ][i];
    if (i === 8) {
      rect("#93bccc", 12, 1, 5, 30);
      rect(cream, 2, 12, 27, 7);
      rect(cream, 3, 7, 4, 17);
      rect("#59acdf", 23, 13, 4, 4);
      continue;
    }
    for (const x of [7, 24]) {
      blob(ink, x, 22, 4, 4);
      blob("#c7cedd", x, 22, 2, 2);
    }
    if (i < 3) {
      rect(paint, 7, 17, 17, i === 1 ? 2 : 4);
      rect(ink, 21, 9, 2, 9);
      rect(ink, 7, 13, 6, 3);
      continue;
    }
    rect(ink, 1, 10, 30, 12);
    rect(paint, 2, 11, 28, 9);
    rect("#ffffff", 3, 11, 24, 1);
    for (let x = 4; x < 27; x += 6) rect("#243759", x, 13, 4, 4);
    if (i === 5) rect("#bcd2de", 1, 6, 18, 14);
    if (i === 7) {
      rect("#293756", 2, 20, 28, 7);
      rect(cream, 2, 21, 27, 2);
      rect(cream, 13, 3, 3, 8);
    }
    rect("#fff1ae", 28, 18, 3, 2);
  }
  for (let k = 0; k < 12; k++)
    for (let f = 0; f < 2; f++) {
      asset("person" + k + "-" + f);
      rect(ink, 10, 5, 12, 12);
      rect(["#efae69", "#935437", "#ffd097"][k % 3], 11, 8, 10, 8);
      rect([ink, brown, "#e89a30", "#763d25"][k % 4], 10, 4, 12, 6);
      rect(ink, 13, 11, 2, 2);
      rect(ink, 19, 11, 2, 2);
      rect(ink, 9, 16, 14, 10);
      rect(
        ["#ec5945", "#53ceed", "#f6d253", "#a394eb", "#edeedf", "#39976f"][
          k % 6
        ],
        11,
        17,
        10,
        7,
      );
      rect(ink, 11, 26, 4, 3 + f * 2);
      rect(ink, 18, 26, 4, 5 - f * 2);
    }
  for (let k = 0; k < 4; k++) {
    asset("animal" + k);
    const c = ["#b5652c", "#5c5567", "#fff9d8", "#89e2f7"][k];
    if (k < 2) {
      rect(ink, 6, 13, 18, 10);
      rect(c, 7, 13, 16, 8);
      rect(c, 20, 6, 8, 11);
      rect(ink, 25, 9, 2, 2);
      rect(ink, 8, 22, 3, 6);
      rect(ink, 20, 22, 3, 6);
      rect(brown, 21, 2, 2, 6);
    } else {
      for (let j = -10; j <= 10; j++)
        rect(c, 16 + j, 17 - Math.abs(j) / 2, 2, 3);
      rect(c, 13, 15, 7, 6);
    }
  }
  for (let kind = 0; kind < 3; kind++)
    for (let dir = 0; dir < 2; dir++) {
      asset("deck" + kind + dir);
      g.save();
      if (dir) {
        g.translate(32, 0);
        g.rotate(Math.PI / 2);
      }
      rect(ink, 0, 3, 32, 28);
      for (let i = 0; i < 32; i += 4)
        rect(["#bd7b42", "#c2b398", "#62728e"][kind], i, 5, kind ? 4 : 3, 22);
      for (const y of [4, 24]) {
        rect(ink, 0, y, 32, 4);
        rect("#e4d6b2", 0, y, 32, 2);
        for (const x of [1, 25]) {
          rect(ink, x, y - 3, 6, 8);
          rect("#ffe1a0", x + 1, y - 3, 4, 4);
        }
      }
      if (kind === 2) rect("#ffde71", 0, 15, 18, 2);
      g.restore();
    }
  for (let i = 0; i < 5; i++) {
    asset("plot" + i);
    rect(ink, 3, 14, 26, 15);
    rect(i ? "#857d82" : "#795339", 4, 15, 24, 13);
    for (let x = 4; x < 29; x += 5) rect("#e3c58d", x, 13, 2, 4);
    if (i > 1) {
      rect(ink, 3, 8, 26, 16);
      for (let y = 9; y < 24; y += 4) rect("#b86a40", 4, y, 24, 3);
    }
    if (i > 2) {
      rect(ink, 13, 12, 6, 13);
      rect("#884831", 14, 13, 4, 12);
      rect("#ffc161", 17, 19, 1, 1);
    }
    if (i > 3) {
      for (const x of [6, 21]) {
        rect(ink, x, 13, 5, 6);
        rect("#abd2d8", x + 1, 14, 3, 4);
      }
    }
  }
  asset("works");
  rect(ink, 6, 10, 20, 12);
  for (let x = 8; x < 24; x += 6) rect("#ffd364", x, 12, 4, 8);
  asset("pointer");
  // A small outlined gold chevron stays legible over sand and snow.
  for (let i = 0; i < 11; i++) {
    rect(ink, 3 + i, 8 + i * 1.25, 5, 9);
    rect(ink, 24 - i, 8 + i * 1.25, 5, 9);
  }
  for (let i = 0; i < 11; i++) {
    const c = i < 4 ? "#fff8ad" : "#ffbd41";
    rect(c, 5 + i, 10 + i * 1.25, 2, 5);
    rect(c, 25 - i, 10 + i * 1.25, 2, 5);
  }
  asset("window");
  for (let x = 7; x < 26; x += 6) {
    rect("#ffb12e88", x - 1, 16, 6, 7);
    rect("#ffe894", x + 1, 18, 2, 3);
  }
  asset("glow");
  const halo = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  halo.addColorStop(0, "#fffad1");
  halo.addColorStop(0.23, "#ffcc6399");
  halo.addColorStop(1, "#ff832100");
  g.fillStyle = halo;
  g.fillRect(0, 0, 32, 32);
  asset("wave");
  rect("#d7ffff", 2, 13, 13, 2);
  rect("#eaffff", 14, 11, 10, 2);
  rect("#d7ffff", 20, 18, 9, 1);
  asset("cloud");
  for (let j = 0; j < 6; j++)
    blob("#ffffff", 6 + j * 4, 15 + Math.sin(j * 2) * 3, 5, 4);
  asset("fire");
  blob("#f53e15", 16, 19, 9, 11);
  blob("#ff9a18", 15, 20, 6, 8);
  blob(cream, 16, 24, 3, 5);
  rect("#ff8c00", 11, 3, 3, 4);
  return { image: g.canvas, ids };
}
