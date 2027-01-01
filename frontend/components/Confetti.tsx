"use client";
import { useEffect, useRef } from "react";

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vrot: number;
  alpha: number;
};

const COLORS = ["#ffc61a", "#ff4d6d", "#00d084", "#38bdf8", "#a855f7", "#ffffff", "#8c1d2c", "#fb923c"];

export default function Confetti({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = ref.current;
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;

    let raf = 0;
    let alive = true;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const pieces: Piece[] = [];
    const spawnBurst = (ox: number, oy: number, count: number, spread = Math.PI * 0.65, baseAngle = -Math.PI / 2) => {
      for (let i = 0; i < count; i++) {
        const angle = baseAngle + (Math.random() - 0.5) * spread;
        const speed = 7 + Math.random() * 11;
        pieces.push({
          x: ox,
          y: oy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          w: 7 + Math.random() * 7,
          h: 4 + Math.random() * 5,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.35,
          alpha: 1,
        });
      }
    };

    spawnBurst(canvas.width * 0.5, canvas.height * 0.55, 110, Math.PI * 0.9);
    const t1 = window.setTimeout(() => {
      if (alive) spawnBurst(canvas.width * 0.15, canvas.height * 0.65, 70, Math.PI * 0.55, -Math.PI * 0.38);
    }, 350);
    const t2 = window.setTimeout(() => {
      if (alive) spawnBurst(canvas.width * 0.85, canvas.height * 0.65, 70, Math.PI * 0.55, -Math.PI * 0.62);
    }, 550);
    const t3 = window.setTimeout(() => {
      if (alive) spawnBurst(canvas.width * 0.5, canvas.height * 0.25, 80, Math.PI * 1.1);
    }, 900);

    const tick = () => {
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.vx *= 0.992;
        p.rot += p.vrot;
        if (p.y > canvas.height * 0.78) p.alpha -= 0.018;
        if (p.alpha <= 0 || p.y > canvas.height + 40) {
          pieces.splice(i, 1);
          continue;
        }
        c.save();
        c.globalAlpha = Math.max(0, p.alpha);
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        c.restore();
      }
      if (pieces.length > 0 && alive) raf = requestAnimationFrame(tick);
      else c.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener("resize", resize);
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={ref} className="confetti-canvas" aria-hidden="true" />;
}
