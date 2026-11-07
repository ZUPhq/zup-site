"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { GlassButton } from "@/components/GlassButton";

// ---------------------------------------------------------------------------
// ZUP pixel space shooter. Plain 2D canvas, no libraries, no external assets.
// Desktop: arrow keys / WASD or the mouse to move. Phone: drag anywhere, the
// ship follows the finger (kept above it so the finger never hides the ship).
// The ship fires on its own.
// ---------------------------------------------------------------------------

const YELLOW = "#ffd500";
const RED = "#ff4d4d";
const ORANGE = "#ff8a3d";
const BEST_KEY = "zup-game-best";

// Pixel sprites ("#" = filled).
const SHIP = [
  "....#....",
  "....#....",
  "...###...",
  "..#####..",
  ".##.#.##.",
  "#########",
  "##.###.##",
  "#...#...#",
];
const DRONE = [
  "...#...",
  "..###..",
  ".##.##.",
  "###.###",
  ".##.##.",
  "..###..",
  "...#...",
];
const HUNTER = [
  "#.......#",
  "##.....##",
  "###.#.###",
  ".#######.",
  "..##.##..",
  "...#.#...",
];
const STAR = [".#.", "###", ".#."];

type Sprite = string[];

// Pre-render each sprite once into an offscreen canvas.
function bakeSprite(sprite: Sprite, color: string, px: number) {
  const c = document.createElement("canvas");
  c.width = sprite[0].length * px;
  c.height = sprite.length * px;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  sprite.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === "#") g.fillRect(x * px, y * px, px, px);
    })
  );
  return c;
}

type Enemy = {
  kind: "drone" | "hunter";
  x: number;
  y: number;
  baseX: number;
  vy: number;
  phase: number;
  hp: number;
  fireIn: number;
  w: number;
  h: number;
};
type Bullet = { x: number; y: number; vx: number; vy: number };
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
};
type Star = { x: number; y: number; speed: number; bright: boolean };

type Phase = "playing" | "over";

export default function SpaceGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [lives, setLives] = useState(3);
  const [phase, setPhase] = useState<Phase>("playing");
  const [showHint, setShowHint] = useState(true);
  const restartRef = useRef<() => void>(() => {});
  const playAgainRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (phase === "over") playAgainRef.current?.focus();
  }, [phase]);

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(BEST_KEY)) || 0);
    } catch {
      /* storage unavailable: best score is simply not remembered */
    }
    const t = setTimeout(() => setShowHint(false), 4500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let px = 4; // size of one sprite pixel, in CSS px
    let sprites: Record<string, HTMLCanvasElement> = {};

    const state = {
      x: 0,
      y: 0,
      targetX: null as number | null,
      targetY: null as number | null,
      lives: 3,
      score: 0,
      invuln: 0,
      fireIn: 0,
      spawnIn: 1,
      time: 0,
      over: false,
      enemies: [] as Enemy[],
      bullets: [] as Bullet[],
      enemyBullets: [] as Bullet[],
      particles: [] as Particle[],
      stars: [] as Star[],
    };
    const keys = new Set<string>();

    const shipW = () => SHIP[0].length * px;
    const shipH = () => SHIP.length * px;

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      px = Math.max(3, Math.round(Math.min(W, H) / 105));
      const bake = (s: Sprite, c: string) => bakeSprite(s, c, px * dpr);
      sprites = {
        ship: bake(SHIP, YELLOW),
        drone: bake(DRONE, RED),
        hunter: bake(HUNTER, ORANGE),
        star: bake(STAR, "#ffffff"),
        starDim: bake(STAR, "rgba(255,255,255,0.35)"),
      };
      state.x = Math.min(Math.max(state.x || W / 2, shipW() / 2), W - shipW() / 2);
      state.y = Math.min(Math.max(state.y || H * 0.82, H * 0.3), H - shipH());
      const want = Math.round((W * H) / 22000);
      while (state.stars.length < want) {
        state.stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          speed: 15 + Math.random() * 45,
          bright: Math.random() < 0.3,
        });
      }
      state.stars.length = Math.min(state.stars.length, want);
    }

    function reset() {
      state.x = W / 2;
      state.y = H * 0.82;
      state.targetX = null;
      state.targetY = null;
      state.lives = 3;
      state.score = 0;
      state.invuln = 1.5;
      state.fireIn = 0;
      state.spawnIn = 1;
      state.time = 0;
      state.over = false;
      state.enemies = [];
      state.bullets = [];
      state.enemyBullets = [];
      state.particles = [];
      setScore(0);
      setLives(3);
      setPhase("playing");
    }
    restartRef.current = reset;

    function explode(x: number, y: number, color: string, n = 14) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 60 + Math.random() * 160;
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.4 + Math.random() * 0.4,
          color,
        });
      }
    }

    function spawnEnemy() {
      const difficulty = Math.min(1, state.time / 90);
      const hunter = Math.random() < 0.25 + difficulty * 0.35;
      const sprite = hunter ? HUNTER : DRONE;
      const w = sprite[0].length * px;
      const h = sprite.length * px;
      const x = w / 2 + px * 6 + Math.random() * Math.max(1, W - w - px * 12);
      state.enemies.push({
        kind: hunter ? "hunter" : "drone",
        x,
        y: -h,
        baseX: x,
        vy: (hunter ? 55 : 70) * (1 + difficulty * 0.8) * (H / 800 + 0.4),
        phase: Math.random() * Math.PI * 2,
        hp: hunter ? 2 : 1,
        fireIn: 1 + Math.random() * 2,
        w,
        h,
      });
    }

    function hitPlayer() {
      if (state.invuln > 0 || state.over) return;
      explode(state.x, state.y, YELLOW, 22);
      state.lives -= 1;
      setLives(state.lives);
      state.invuln = 1.8;
      if (state.lives <= 0) {
        state.over = true;
        setPhase("over");
        setBest((b) => {
          const nb = Math.max(b, state.score);
          try {
            localStorage.setItem(BEST_KEY, String(nb));
          } catch {
            /* ignore */
          }
          return nb;
        });
      }
    }

    const overlap = (
      ax: number,
      ay: number,
      aw: number,
      ah: number,
      bx: number,
      by: number,
      bw: number,
      bh: number
    ) => Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;

    function update(dt: number) {
      state.time += dt;

      for (const s of state.stars) {
        s.y += s.speed * dt;
        if (s.y > H + 10) {
          s.y = -10;
          s.x = Math.random() * W;
        }
      }

      if (!state.over) {
        // Keyboard has priority over the pointer target.
        const speed = Math.max(W, H) * 0.55;
        let dx = 0;
        let dy = 0;
        if (keys.has("ArrowLeft") || keys.has("a")) dx -= 1;
        if (keys.has("ArrowRight") || keys.has("d")) dx += 1;
        if (keys.has("ArrowUp") || keys.has("w")) dy -= 1;
        if (keys.has("ArrowDown") || keys.has("s")) dy += 1;
        if (dx || dy) {
          state.targetX = null;
          state.targetY = null;
          state.x += dx * speed * dt;
          state.y += dy * speed * dt;
        } else if (state.targetX !== null && state.targetY !== null) {
          const k = 1 - Math.exp(-14 * dt);
          state.x += (state.targetX - state.x) * k;
          state.y += (state.targetY - state.y) * k;
        }
        state.x = Math.min(Math.max(state.x, shipW() / 2), W - shipW() / 2);
        state.y = Math.min(Math.max(state.y, H * 0.3), H - shipH() / 2 - 8);

        state.fireIn -= dt;
        if (state.fireIn <= 0) {
          state.fireIn = 0.22;
          state.bullets.push({
            x: state.x,
            y: state.y - shipH() / 2,
            vx: 0,
            vy: -Math.max(520, H * 0.9),
          });
        }

        // Enemies come faster over time.
        state.spawnIn -= dt;
        if (state.spawnIn <= 0) {
          spawnEnemy();
          state.spawnIn =
            Math.max(0.35, 1.3 - state.time / 60) * (0.7 + Math.random() * 0.6);
        }
      }

      if (state.invuln > 0) state.invuln -= dt;

      for (const b of state.bullets) b.y += b.vy * dt;
      state.bullets = state.bullets.filter((b) => b.y > -20);

      for (const b of state.enemyBullets) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      state.enemyBullets = state.enemyBullets.filter(
        (b) => b.y < H + 20 && b.y > -20 && b.x > -20 && b.x < W + 20
      );

      for (const e of state.enemies) {
        e.y += e.vy * dt;
        e.phase += dt * (e.kind === "hunter" ? 1.6 : 2.4);
        e.x = e.baseX + Math.sin(e.phase) * px * 6;
        if (e.kind === "hunter" && !state.over) {
          e.fireIn -= dt;
          if (e.fireIn <= 0 && e.y > 0 && e.y < H * 0.7) {
            e.fireIn = 1.4 + Math.random() * 1.6;
            const ang = Math.atan2(state.y - e.y, state.x - e.x);
            const v = Math.max(220, H * 0.38);
            state.enemyBullets.push({
              x: e.x,
              y: e.y + e.h / 2,
              vx: Math.cos(ang) * v,
              vy: Math.sin(ang) * v,
            });
          }
        }
      }

      for (const b of state.bullets) {
        for (const e of state.enemies) {
          if (e.hp > 0 && overlap(b.x, b.y, px, px * 3, e.x, e.y, e.w, e.h)) {
            e.hp -= 1;
            b.y = -999;
            if (e.hp <= 0) {
              explode(e.x, e.y, e.kind === "hunter" ? ORANGE : RED);
              state.score += e.kind === "hunter" ? 25 : 10;
              setScore(state.score);
            } else {
              explode(e.x, e.y, "#ffffff", 4);
            }
            break;
          }
        }
      }

      if (!state.over) {
        const sw = shipW() * 0.7;
        const sh = shipH() * 0.7;
        for (const e of state.enemies) {
          if (e.hp > 0 && overlap(state.x, state.y, sw, sh, e.x, e.y, e.w, e.h)) {
            e.hp = 0;
            explode(e.x, e.y, RED);
            hitPlayer();
          }
        }
        for (const b of state.enemyBullets) {
          if (overlap(state.x, state.y, sw, sh, b.x, b.y, px, px)) {
            b.y = H + 999;
            hitPlayer();
          }
        }
      }
      state.enemies = state.enemies.filter((e) => e.hp > 0 && e.y < H + e.h);

      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
      }
      state.particles = state.particles.filter((p) => p.life > 0);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      for (const s of state.stars) {
        const img = s.bright ? sprites.star : sprites.starDim;
        const scale = s.bright ? 1 : 0.6;
        const w = (img.width / dpr) * scale;
        const h = (img.height / dpr) * scale;
        ctx.drawImage(img, s.x - w / 2, s.y - h / 2, w, h);
      }

      for (const e of state.enemies) {
        const img = e.kind === "hunter" ? sprites.hunter : sprites.drone;
        ctx.drawImage(img, e.x - e.w / 2, e.y - e.h / 2, e.w, e.h);
      }

      ctx.fillStyle = YELLOW;
      for (const b of state.bullets)
        ctx.fillRect(b.x - px / 2, b.y - px * 1.5, px, px * 3);
      ctx.fillStyle = ORANGE;
      for (const b of state.enemyBullets)
        ctx.fillRect(b.x - px / 2, b.y - px / 2, px, px);

      for (const p of state.particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - px / 2, p.y - px / 2, px, px);
      }
      ctx.globalAlpha = 1;

      const blink = state.invuln > 0 && Math.floor(state.invuln * 10) % 2 === 0;
      if (!state.over && !blink) {
        ctx.drawImage(
          sprites.ship,
          state.x - shipW() / 2,
          state.y - shipH() / 2,
          shipW(),
          shipH()
        );
      }
    }

    // Main loop with clamped delta; stops while the tab is hidden.
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      draw();
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const normKey = (k: string) => (k.length === 1 ? k.toLowerCase() : k);
    const onKeyDown = (e: KeyboardEvent) => {
      // Leave browser shortcuts (Cmd+Left, Alt+Left, Cmd+D...) alone. On macOS
      // a key released while Cmd is held never sends keyup, so it would stick.
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = normKey(e.key);
      // Enter / Space restart after game over (unless a link has focus).
      if (state.over && (k === "Enter" || k === " ")) {
        const t = e.target as HTMLElement | null;
        if (t && t.tagName === "A") return;
        e.preventDefault();
        reset();
        return;
      }
      if (k.startsWith("Arrow") || (k.length === 1 && "wasd".includes(k))) {
        keys.add(k);
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Meta" || e.key === "Control" || e.key === "Alt") {
        keys.clear();
        return;
      }
      keys.delete(normKey(e.key));
    };
    const onBlur = () => keys.clear();

    // Mouse: the ship follows the cursor. Touch/pen: it follows the finger
    // while it is down, offset upwards so the finger does not cover it.
    const setTarget = (e: PointerEvent) => {
      const above = e.pointerType === "mouse" ? 0 : shipH() * 1.6;
      state.targetX = e.clientX;
      state.targetY = e.clientY - above;
    };
    const onPointerDown = (e: PointerEvent) => {
      setTarget(e);
      if (e.pointerType !== "mouse") canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || e.buttons) setTarget(e);
    };

    resize();
    reset();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  const restart = useCallback(() => restartRef.current(), []);

  return (
    <div className="fixed inset-0 select-none overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block"
        style={{ touchAction: "none" }}
        role="img"
        aria-label="ZUP space shooter game"
      />

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] font-display text-sm font-semibold text-white sm:px-8 sm:text-base">
        <div className="flex flex-col gap-1">
          <span>Score {score}</span>
          <span className="text-white/45">Best {Math.max(best, score)}</span>
        </div>
        <Link
          href="/"
          className="pointer-events-auto text-white/55 transition-colors hover:text-white"
        >
          Back home
        </Link>
        <div className="flex items-center gap-1.5 pt-1" aria-label={`${lives} lives`}>
          {Array.from({ length: 3 }).map((_, i) => (
            <span
              key={i}
              className="inline-block h-3 w-3 rounded-[2px] sm:h-3.5 sm:w-3.5"
              style={{ background: YELLOW, opacity: i < lives ? 1 : 0.15 }}
            />
          ))}
        </div>
      </div>

      {/* Controls hint, fades out after a few seconds */}
      <p
        className="pointer-events-none absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] px-6 text-center font-display text-sm text-white/55 transition-opacity duration-700"
        style={{ opacity: showHint && phase === "playing" ? 1 : 0 }}
      >
        <span className="hidden [@media(pointer:fine)]:inline">
          Arrow keys, WASD or mouse to move.{" "}
        </span>
        <span className="hidden [@media(pointer:coarse)]:inline">
          Drag anywhere to move.{" "}
        </span>
        The ship fires on its own.
      </p>

      {phase === "over" && (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 px-6 text-center"
        >
          <h2
            className="font-display font-bold leading-[1.02] tracking-tight"
            style={{ fontSize: "clamp(2.25rem, 8vw, 5.5rem)" }}
          >
            Game over.
          </h2>
          <p className="mt-6 font-display text-base text-white/70 sm:text-lg">
            Score {score}. Best {Math.max(best, score)}.
          </p>
          <div className="mt-10 flex flex-col items-center gap-6">
            <GlassButton ref={playAgainRef} onClick={restart}>
              Play again
            </GlassButton>
            <Link
              href="/"
              className="font-display text-sm text-white/55 underline-offset-4 transition-colors hover:text-white hover:underline sm:text-base"
            >
              Back to the homepage
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
