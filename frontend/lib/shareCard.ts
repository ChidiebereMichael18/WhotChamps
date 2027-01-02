export async function buildWinShareImage(opts: {
  winner: string;
  points?: number | null;
  siteUrl: string;
}): Promise<File | null> {
  if (typeof document === "undefined") return null;
  const W = 1080;
  const H = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;

  // Golden radial backdrop
  const bg = c.createRadialGradient(W / 2, H * 0.38, 60, W / 2, H / 2, W * 0.72);
  bg.addColorStop(0, "#ffd84d");
  bg.addColorStop(0.58, "#ffc61a");
  bg.addColorStop(1, "#f2ae00");
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // Subtle decorative confetti
  const colors = ["#ff4d6d", "#00d084", "#38bdf8", "#a855f7", "#ffffff", "#8c1d2c", "#fb923c"];
  for (let i = 0; i < 65; i++) {
    const x = ((i * 197 + 43) % (W - 80)) + 40;
    const y = ((i * 131 + 29) % (H - 80)) + 40;
    c.save();
    c.translate(x, y);
    c.rotate(((i * 37) % 360) * (Math.PI / 180));
    c.fillStyle = colors[i % colors.length];
    c.globalAlpha = 0.85;
    c.fillRect(-10, -5, 20, 10);
    c.restore();
  }

  // Victory modal shadow + card
  const cx = 110;
  const cy = 190;
  const cw = W - 220;
  const ch = H - 360;
  const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  };

  c.fillStyle = "#22110f";
  roundRect(cx, cy + 20, cw, ch, 48);
  c.fill();

  const cardGrad = c.createLinearGradient(0, cy, 0, cy + ch);
  cardGrad.addColorStop(0, "#fff6c9");
  cardGrad.addColorStop(0.62, "#ffffff");
  c.fillStyle = cardGrad;
  roundRect(cx, cy, cw, ch, 48);
  c.fill();
  c.lineWidth = 10;
  c.strokeStyle = "#22110f";
  c.stroke();

  // Golden crown emblem
  c.save();
  c.translate(W / 2, cy + 135);
  c.beginPath();
  c.moveTo(-78, 36);
  c.lineTo(-64, -36);
  c.lineTo(-26, 2);
  c.lineTo(0, -56);
  c.lineTo(26, 2);
  c.lineTo(64, -36);
  c.lineTo(78, 36);
  c.closePath();
  c.fillStyle = "#ffc61a";
  c.fill();
  c.lineWidth = 8;
  c.strokeStyle = "#22110f";
  c.lineJoin = "round";
  c.stroke();
  for (const [px, py] of [[-64, -40], [0, -60], [64, -40]]) {
    c.beginPath();
    c.arc(px, py, 10, 0, Math.PI * 2);
    c.fillStyle = "#fff9e8";
    c.fill();
    c.lineWidth = 5;
    c.stroke();
  }
  c.restore();

  // Eyebrow
  c.textAlign = "center";
  c.fillStyle = "#8c1d2c";
  c.font = "900 32px system-ui, -apple-system, sans-serif";
  c.fillText("CHECK UP! YOU WON!", W / 2, cy + 250);

  // Winner headline
  c.fillStyle = "#22110f";
  c.font = "900 72px Impact, 'Arial Narrow', system-ui, sans-serif";
  const label = `${opts.winner.slice(0, 14)} takes the crown!`;
  c.fillText(label, W / 2, cy + 355);

  // Points burst pill
  if (opts.points && opts.points > 0) {
    const ptsText = `+${opts.points} ${opts.points === 1 ? "point" : "points"} on leaderboard`;
    c.font = "900 32px system-ui, sans-serif";
    const tw = c.measureText(ptsText).width + 72;
    c.fillStyle = "#059669";
    roundRect(W / 2 - tw / 2, cy + 408, tw, 72, 36);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = "#22110f";
    c.stroke();
    c.fillStyle = "#ffffff";
    c.fillText(ptsText, W / 2, cy + 456);
  }

  // Brand footer inside modal
  c.fillStyle = "#8c1d2c";
  c.font = "900 36px Impact, 'Arial Narrow', system-ui, sans-serif";
  c.fillText("WHOT CHAMPIONS", W / 2, cy + ch - 115);

  c.fillStyle = "#5c3a34";
  c.font = "700 26px system-ui, sans-serif";
  const cleanHost = opts.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  c.fillText(`Think you can beat me?  ·  ${cleanHost}`, W / 2, cy + ch - 62);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve(null);
      resolve(new File([blob], "whot-champions-win.png", { type: "image/png" }));
    }, "image/png");
  });
}
