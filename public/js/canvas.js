export function initHeroCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let pointer = { x: -9999, y: -9999, active: false };
  let points = [];
  let rafId = null;

  function readColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
      line: styles.getPropertyValue("--canvas-line").trim() || "rgba(155, 165, 180, 0.12)",
      node: styles.getPropertyValue("--canvas-node").trim() || "rgba(224, 122, 56, 0.45)",
      highlight: styles.getPropertyValue("--canvas-highlight").trim() || "rgba(224, 122, 56, 0.28)"
    };
  }

  let colors = readColors();

  function buildGrid() {
    points = [];
    const spacing = width < 700 ? 64 : 76;
    const cols = Math.ceil(width / spacing) + 1;
    const rows = Math.ceil(height / spacing) + 1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const baseX = c * spacing;
        const baseY = r * spacing;
        points.push({
          baseX,
          baseY,
          x: baseX,
          y: baseY,
          phase: (r * 0.45 + c * 0.32),
          accent: (r + c) % 7 === 0
        });
      }
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildGrid();
    draw(0);
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    const t = time * 0.0008;

    for (const pt of points) {
      const driftX = prefersReduced ? 0 : Math.sin(t + pt.phase) * 3;
      const driftY = prefersReduced ? 0 : Math.cos(t * 0.9 + pt.phase) * 3;
      let targetX = pt.baseX + driftX;
      let targetY = pt.baseY + driftY;

      if (pointer.active && !prefersReduced) {
        const dx = targetX - pointer.x;
        const dy = targetY - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 170) {
          const pull = (1 - dist / 170) * 10;
          targetX += (dx / dist) * pull;
          targetY += (dy / dist) * pull;
        }
      }

      pt.x = targetX;
      pt.y = targetY;
    }

    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1;

    const maxDist = width < 700 ? 82 : 95;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (Math.abs(dx) > maxDist || Math.abs(dy) > maxDist) continue;
        const dist = Math.hypot(dx, dy);
        if (dist <= maxDist) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    for (const pt of points) {
      let nearPointer = false;
      if (pointer.active) {
        nearPointer = Math.hypot(pt.x - pointer.x, pt.y - pointer.y) < 130;
      }
      if (!pt.accent && !nearPointer) continue;

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, nearPointer ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = nearPointer ? colors.node : colors.highlight;
      ctx.fill();
    }

    if (!prefersReduced) {
      rafId = requestAnimationFrame(draw);
    }
  }

  const host = canvas.parentElement;
  host.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  });

  host.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  window.addEventListener("resize", resize);
  window.addEventListener("aesir:themechange", () => {
    colors = readColors();
    if (prefersReduced) draw(0);
  });

  resize();
  if (!prefersReduced) {
    rafId = requestAnimationFrame(draw);
  }

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
  };
}
