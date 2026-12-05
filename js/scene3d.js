/**
 * Immersive 3D Developer Universe — Lightweight 3D Polyhedra Backdrop,
 * Selective Mouse-Responsive 3D Tilt & Cursor Specular Lighting, and Scroll Reveal.
 * Optimized for 60fps performance, clean listener disposal, and prefers-reduced-motion.
 */

const LANG_PALETTES = {
  python: { primary: [59, 130, 246], secondary: [34, 211, 238], accent: [250, 204, 21] },
  java: { primary: [249, 115, 22], secondary: [239, 68, 68], accent: [139, 92, 246] },
  html: { primary: [227, 79, 38], secondary: [251, 146, 60], accent: [34, 211, 238] },
  css: { primary: [56, 189, 248], secondary: [59, 130, 246], accent: [139, 92, 246] },
  javascript: { primary: [234, 179, 8], secondary: [34, 211, 238], accent: [163, 230, 53] },
  cpp: { primary: [99, 102, 241], secondary: [34, 211, 238], accent: [168, 85, 247] },
};

// Geometric definitions for crisp wireframe + translucent faceted 3D polyhedra
function createOctahedron() {
  const vertices = [
    [0, 1.25, 0],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
    [0, -1.25, 0],
  ];
  const edges = [
    [0, 1], [0, 2], [0, 3], [0, 4],
    [5, 1], [5, 2], [5, 3], [5, 4],
    [1, 2], [2, 3], [3, 4], [4, 1],
  ];
  const faces = [
    [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
    [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
  ];
  return { vertices, edges, faces };
}

function createCube() {
  const s = 0.88;
  const vertices = [
    [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
    [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const faces = [
    [0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4],
    [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4],
  ];
  return { vertices, edges, faces };
}

function createPrism() {
  const r = 0.95;
  const h = 0.9;
  const vertices = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    vertices.push([Math.cos(a) * r, -h, Math.sin(a) * r]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    vertices.push([Math.cos(a) * r, h, Math.sin(a) * r]);
  }
  const edges = [];
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    edges.push([i, next], [i + 6, next + 6], [i, i + 6]);
  }
  return { vertices, edges, faces: [] };
}

function rotatePoint([x, y, z], rx, ry, rz) {
  const cy = Math.cos(ry), sy = Math.sin(ry);
  let x1 = x * cy - z * sy;
  let z1 = x * sy + z * cy;

  const cx = Math.cos(rx), sx = Math.sin(rx);
  let y1 = y * cx - z1 * sx;
  let z2 = y * sx + z1 * cx;

  const cz = Math.cos(rz), sz = Math.sin(rz);
  let x2 = x1 * cz - y1 * sz;
  let y2 = x1 * sz + y1 * cz;

  return [x2, y2, z2];
}

export class Universe3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.rafId = null;
    this.lang = "python";
    this.appearance = "dark";
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    this.scrollY = 0;
    this.t = 0;

    this.shapes = [
      {
        mesh: createOctahedron(),
        nx: 0.11, ny: 0.22, size: 78,
        speedX: 0.0022, speedY: 0.0034, speedZ: 0.0014,
        phase: 0.2, parallax: 18, colorKey: "primary",
      },
      {
        mesh: createCube(),
        nx: 0.89, ny: 0.19, size: 68,
        speedX: 0.0018, speedY: -0.0026, speedZ: 0.0011,
        phase: 1.7, parallax: 24, colorKey: "secondary",
      },
      {
        mesh: createPrism(),
        nx: 0.86, ny: 0.78, size: 62,
        speedX: -0.0015, speedY: 0.0021, speedZ: 0.0009,
        phase: 3.1, parallax: 14, colorKey: "accent",
      },
    ];

    this._onResize = this._onResize.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onScroll = this._onScroll.bind(this);
    this._onVisibility = this._onVisibility.bind(this);
    this._tick = this._tick.bind(this);

    if (this.canvas && this.ctx) {
      this._onResize();
      window.addEventListener("resize", this._onResize, { passive: true });
      window.addEventListener("pointermove", this._onPointerMove, { passive: true });
      window.addEventListener("scroll", this._onScroll, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);
      this.drawFrame();
      if (!this.reducedMotion) {
        this.start();
      }
    }
  }

  setTheme(langId, appearance) {
    if (langId) this.lang = langId;
    if (appearance) this.appearance = appearance;
    if (this.reducedMotion) this.drawFrame();
  }

  _onResize() {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.reducedMotion) this.drawFrame();
  }

  _onPointerMove(e) {
    if (this.reducedMotion) return;
    this.mouse.tx = (e.clientX / Math.max(1, this.w) - 0.5) * 2;
    this.mouse.ty = (e.clientY / Math.max(1, this.h) - 0.5) * 2;
  }

  _onScroll() {
    this.scrollY = window.scrollY || 0;
  }

  _onVisibility() {
    if (document.hidden) {
      this.stop();
    } else if (!this.reducedMotion) {
      this.start();
    }
  }

  start() {
    if (this.rafId || !this.ctx) return;
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _tick() {
    this.t += 1;
    this.mouse.x += (this.mouse.tx - this.mouse.x) * 0.05;
    this.mouse.y += (this.mouse.ty - this.mouse.y) * 0.05;
    this.drawFrame();
    this.rafId = requestAnimationFrame(this._tick);
  }

  drawFrame() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    const isLight = this.appearance === "light";
    const palette = LANG_PALETTES[this.lang] || LANG_PALETTES.python;

    // Subtle perspective coordinate grid near bottom horizon
    ctx.save();
    const gridAlpha = isLight ? 0.055 : 0.06;
    ctx.strokeStyle = `rgba(${palette.primary[0]}, ${palette.primary[1]}, ${palette.primary[2]}, ${gridAlpha})`;
    ctx.lineWidth = 1;
    const horizonY = this.h * 0.72;
    const vanishX = this.w * 0.5 + this.mouse.x * 28;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 95, horizonY);
      ctx.lineTo(vanishX + i * 320, this.h + 40);
      ctx.stroke();
    }
    for (let j = 1; j <= 4; j++) {
      const y = horizonY + Math.pow(j / 4, 1.8) * (this.h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.w, y);
      ctx.stroke();
    }
    ctx.restore();

    // Skip heavy geometric shapes on very narrow screens to preserve clean mobile reading space
    const scaleFactor = this.w < 768 ? 0.65 : 1;

    this.shapes.forEach((item) => {
      const rgb = palette[item.colorKey] || palette.primary;
      const cx = item.nx * this.w + this.mouse.x * item.parallax;
      const floatY = Math.sin(this.t * 0.014 + item.phase) * 10;
      const scrollShift = Math.min(80, this.scrollY * 0.06);
      const cy = item.ny * this.h + floatY - scrollShift + this.mouse.y * item.parallax;

      const rx = this.t * item.speedX + item.phase + this.mouse.y * 0.25;
      const ry = this.t * item.speedY + item.phase + this.mouse.x * 0.35;
      const rz = this.t * item.speedZ;
      const size = item.size * scaleFactor;
      const focal = 4.2;

      const projected = item.mesh.vertices.map((v) => {
        const [x, y, z] = rotatePoint(v, rx, ry, rz);
        const p = focal / (focal + z);
        return [cx + x * size * p, cy + y * size * p, z];
      });

      // Soft volumetric halo behind polyhedron
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 1.65);
      grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isLight ? 0.1 : 0.16})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // Subtle translucent faces
      if (item.mesh.faces.length) {
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isLight ? 0.045 : 0.055})`;
        item.mesh.faces.forEach((face) => {
          ctx.beginPath();
          face.forEach((vi, idx) => {
            const pt = projected[vi];
            if (idx === 0) ctx.moveTo(pt[0], pt[1]);
            else ctx.lineTo(pt[0], pt[1]);
          });
          ctx.closePath();
          ctx.fill();
        });
      }

      // Crisp 3D wireframe edges
      ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isLight ? 0.28 : 0.34})`;
      ctx.lineWidth = 1.1;
      item.mesh.edges.forEach(([a, b]) => {
        const pa = projected[a];
        const pb = projected[b];
        ctx.beginPath();
        ctx.moveTo(pa[0], pa[1]);
        ctx.lineTo(pb[0], pb[1]);
        ctx.stroke();
      });

      // Specular vertex nodes
      ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isLight ? 0.45 : 0.65})`;
      projected.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  destroy() {
    this.stop();
    window.removeEventListener("resize", this._onResize);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("scroll", this._onScroll);
    document.removeEventListener("visibilitychange", this._onVisibility);
  }
}

/**
 * Selective Mouse-Responsive 3D Tilt & Cursor Specular Spotlight.
 * Attach via `data-tilt` attribute; safely skips touch devices and reduced-motion users.
 */
export function initInteractiveTilt(root = document) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  if (reducedMotion || !finePointer) return;

  const targets = root.querySelectorAll("[data-tilt]");
  targets.forEach((el) => {
    if (el.dataset.tiltBound === "1") return;
    el.dataset.tiltBound = "1";

    const maxDeg = Number(el.dataset.tiltMax || 5.5);
    let raf = null;

    el.addEventListener("pointermove", (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const ry = (px - 0.5) * 2 * maxDeg;
        const rx = (0.5 - py) * 2 * maxDeg;

        el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        el.classList.add("is-tilting");
      });
    });

    el.addEventListener("pointerleave", () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      el.classList.remove("is-tilting");
    });
  });
}

/**
 * Subtle scroll-linked reveal observer for below-the-fold sections.
 * Keeps critical content immediately visible (zero latency) while elevating entrance polish.
 */
export function initScrollReveals() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = document.querySelectorAll("[data-reveal]");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
  );

  els.forEach((el) => observer.observe(el));
}
