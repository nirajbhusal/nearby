"use client";

import { useEffect, useRef } from "react";
import { BrandMark } from "@/components/brand/Logo";
import { ktmDay } from "@/lib/nepal/format";
import { NYE_DAY_KEY, newYearOpen } from "@/lib/new-year";
import { playSound, readSoundOn } from "@/lib/sound";

const COLORS = ["#ffb81f", "#f28a00", "#ff7cc0", "#ff5f38", "#bfe847", "#83b7ff", "#ffffff"];

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Home greeting for the first week of 2027. Hidden again after 7 January. */
export function NewYearBanner() {
  return (
    <section className="nye-banner" aria-label="Happy New Year 2027">
      <div className="nye-stage" aria-hidden="true">
        <span className="nye-spark nye-spark-a" />
        <span className="nye-spark nye-spark-b" />
        <span className="nye-spark nye-spark-c" />
        <span className="nye-spark nye-spark-d" />
        <span className="nye-bit nye-bit-a" />
        <span className="nye-bit nye-bit-b" />
        <span className="nye-bit nye-bit-c" />
        <span className="nye-bit nye-bit-d" />
        <span className="nye-bit nye-bit-e" />
        <BrandMark className="nye-mark" />
      </div>
      <p className="nye-kicker">Happy New Year</p>
      <h2 className="shout nye-go">2027, let&apos;s go</h2>
    </section>
  );
}

/** Short confetti on the first visit of the day. Pointers pass through. */
export function NewYearCheer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (newYearOpen()) root.dataset.nye = "on";
      else delete root.dataset.nye;
    };
    sync();
    const timer = window.setInterval(sync, 60_000);

    if (!newYearOpen() || reducedMotion()) {
      return () => window.clearInterval(timer);
    }

    const today = ktmDay(new Date());
    try {
      if (localStorage.getItem(NYE_DAY_KEY) === today) {
        return () => window.clearInterval(timer);
      }
      localStorage.setItem(NYE_DAY_KEY, today);
    } catch {
      /* private mode still gets the burst */
    }

    const canvas = canvasRef.current;
    if (!canvas) return () => window.clearInterval(timer);
    const context = canvas.getContext("2d");
    if (!context) return () => window.clearInterval(timer);

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * ratio);
      canvas.height = Math.floor(window.innerHeight * ratio);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();

    const count = window.innerWidth < 500 ? 28 : 42;
    const bits = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: -20 - Math.random() * window.innerHeight * 0.35,
      w: 5 + Math.random() * 5,
      h: 8 + Math.random() * 6,
      vx: -0.6 + Math.random() * 1.2,
      vy: 1.6 + Math.random() * 2.2,
      rot: Math.random() * Math.PI,
      vr: -0.08 + Math.random() * 0.16,
      color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? COLORS[0],
    }));

    let frame = 0;
    const started = performance.now();
    const draw = (now: number) => {
      const elapsed = now - started;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const bit of bits) {
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.rot += bit.vr;
        context.save();
        context.translate(bit.x, bit.y);
        context.rotate(bit.rot);
        context.globalAlpha = Math.max(0, 1 - elapsed / 1800);
        context.fillStyle = bit.color;
        context.fillRect(-bit.w / 2, -bit.h / 2, bit.w, bit.h);
        context.restore();
      }
      if (elapsed < 1800) frame = window.requestAnimationFrame(draw);
      else context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
    frame = window.requestAnimationFrame(draw);

    const cheer = () => {
      if (readSoundOn()) playSound("cheer");
    };
    window.addEventListener("pointerdown", cheer, { once: true });
    window.addEventListener("keydown", cheer, { once: true });

    return () => {
      window.clearInterval(timer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", cheer);
      window.removeEventListener("keydown", cheer);
    };
  }, []);

  return <canvas ref={canvasRef} className="nye-confetti" aria-hidden="true" />;
}
