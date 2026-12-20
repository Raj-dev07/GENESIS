// Hand drawn 9-row pixel lettering with a stepped outline and cast shadow.
export function title(c: HTMLCanvasElement) {
  const letters: Record<string, string[]> = {
    G: [
      "01111110",
      "11111111",
      "11000011",
      "11000000",
      "11001111",
      "11001111",
      "11000011",
      "11111111",
      "01111110",
    ],
    E: [
      "1111111",
      "1111111",
      "1100000",
      "1100000",
      "1111110",
      "1100000",
      "1100000",
      "1111111",
      "1111111",
    ],
    N: [
      "11000011",
      "11100011",
      "11110011",
      "11110011",
      "11011011",
      "11001111",
      "11001111",
      "11000111",
      "11000011",
    ],
    S: [
      "01111110",
      "11111111",
      "11000011",
      "11000000",
      "01111110",
      "00000011",
      "11000011",
      "11111111",
      "01111110",
    ],
    I: ["1111", "1111", "0110", "0110", "0110", "0110", "0110", "1111", "1111"],
  };
  c.width = 234;
  c.height = 50;
  const g = c.getContext("2d")!;
  function layer(color: string | CanvasGradient, drop: number, border: number) {
    let x = 5;
    g.fillStyle = color;
    for (let l of "GENESIS") {
      const a = letters[l];
      a.forEach((row, y) =>
        [...row].forEach((v, j) => {
          if (+v)
            g.fillRect(
              x + j * 4 - border,
              4 + y * 4 + drop - border,
              4 + 2 * border,
              4 + 2 * border,
            );
        }),
      );
      x += a[0].length * 4 + 4;
    }
  }
  layer("#120e27", 5, 3);
  layer("#241936", 0, 3);
  layer("#7a412e", 4, 1);
  layer("#c3793f", 2, 1);
  layer("#ffb954", 0, 1);
  const grad = g.createLinearGradient(0, 4, 0, 40);
  ["#fffef2", "#ffface", "#fff0ad", "#ffcf65"].forEach((v, i) => {
    grad.addColorStop(i / 4, v);
    grad.addColorStop((i + 1) / 4, v);
  });
  layer(grad, 0, 0);
}
export function animateSky(c: HTMLCanvasElement, t: number) {
  const w = Math.floor(innerWidth / 2),
    h = Math.floor(innerHeight / 2);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 74; i++) {
    const x = ((i * 337 + t * 0.005 * ((i % 3) + 1)) % w) | 0,
      y = (h - ((i * 157 + t * 0.008) % h)) | 0;
    g.fillStyle = y < h * 0.35 ? "#fff9db" : "#ffdb68";
    g.globalAlpha = 0.5 + 0.46 * Math.sin(t / 410 + i);
    g.fillRect(x, y, 1 + (i % 2), 1 + (i % 2));
    if (i % 6 === 0) {
      g.fillRect(x - 2, y, 5, 1);
      g.fillRect(x, y - 2, 1, 5);
    }
  }
  g.fillStyle = "#191838";
  g.globalAlpha = 0.85;
  for (let j = 0; j < 7; j++) {
    const x = (((t / 94 + j * 11) % (w + 170)) - 95) | 0,
      y = Math.round(
        h * 0.36 + Math.abs(j - 3) * 6 + Math.cos(t / 1000 + j) * 4,
      );
    for (let i = -3; i <= 3; i++)
      g.fillRect(
        x + i,
        y + Math.round(Math.sin(t / 165 + j) * Math.abs(i) * 0.6),
        1,
        1,
      );
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = "#ffed8a";
    g.globalAlpha = 0.4 + 0.37 * Math.sin(i + t / 310);
    g.fillRect(
      (w * (0.44 + 0.23 * Math.sin(i * 3)) + Math.sin(t / 600 + i) * 4) | 0,
      (h * (0.78 + (i % 9) * 0.014)) | 0,
      (i % 7) + 1,
      1,
    );
  }
}
