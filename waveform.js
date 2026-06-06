/* ============================================================
   Oscilloscope — live signal waveform for the HUD
   A faux voice signal: layered sines + drifting envelope.
   Cursor-reactive: hovering deforms the trace toward the pointer
   and rides a glowing node along it; releasing relaxes back to ambient.
   ============================================================ */

function createScope(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
  let energy = 0.32;        // current amplitude envelope
  let target = 0.32;        // target amplitude
  let t = 0;
  let raf = null;

  // pointer interaction state
  let pInfluence = 0;       // 0..1 current pull strength
  let pTarget = 0;          // 0..1 desired pull strength
  let pX = 0.5;             // normalized cursor x (0..1)
  let pY = 0;               // normalized cursor y from center (-1..1)
  let pXs = 0.5, pYs = 0;   // smoothed cursor position

  function resize() {
    const r = canvas.getBoundingClientRect();
    w = r.width; h = r.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function css(varName) {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }
  function withAlpha(c, a) {
    if (c.startsWith('oklch')) return c.replace(')', ` / ${a})`);
    return c;
  }

  // a pseudo speech envelope so it feels alive, not metronomic
  function envelope(time) {
    return (
      0.5 +
      0.32 * Math.sin(time * 1.7) +
      0.18 * Math.sin(time * 4.3 + 1.1) +
      0.12 * Math.sin(time * 9.1 + 0.4)
    );
  }

  // gaussian falloff around the cursor x
  function bump(nx) {
    const d = nx - pXs;
    const sigma = 0.13;
    return Math.exp(-(d * d) / (2 * sigma * sigma));
  }

  function draw() {
    t += 0.016;
    energy += (target - energy) * 0.06;
    target = 0.22 + 0.5 * Math.max(0, envelope(t * 0.6));

    // ease pointer state
    pInfluence += (pTarget - pInfluence) * 0.12;
    pXs += (pX - pXs) * 0.18;
    pYs += (pY - pYs) * 0.18;

    ctx.clearRect(0, 0, w, h);
    const mid = h / 2;
    const sig = css('--signal') || '#8be8c0';
    const dim = css('--signal-dim') || '#5cc79a';

    // baseline grid
    ctx.strokeStyle = css('--line-soft') || '#2a2f33';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();

    const steps = Math.max(60, Math.floor(w));
    const amp = mid * 0.82 * energy;
    const cursorY = mid + pYs * (mid * 0.9);  // where the pointer is, in px

    // y of a layer at sample i, with cursor deformation folded in
    function yAt(i, freq, scale, phase) {
      const nx = i / steps;
      const x = nx * w;
      const p = nx * Math.PI * 2 * freq + t * 2.2 + phase;
      const burst = Math.sin(nx * Math.PI * 3 + t * 1.3);
      let y = mid + Math.sin(p) * amp * scale * (0.55 + 0.45 * burst);
      // pull the local region toward the cursor
      const g = bump(nx) * pInfluence;
      if (g > 0.001) y = y * (1 - g) + cursorY * g;
      return { x, y };
    }

    function layer(phase, freq, scale, alpha, lw) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const { x, y } = yAt(i, freq, scale, phase);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = alpha < 1 ? withAlpha(dim, alpha) : sig;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    // back layers (faint)
    layer(0.0, 2.0, 0.5, 0.25, 1);
    layer(1.4, 3.0, 0.32, 0.18, 1);

    // primary glowing trace
    ctx.shadowColor = sig;
    ctx.shadowBlur = 9 + pInfluence * 8;
    layer(0.0, 1.5, 1.0, 1, 1.8);
    ctx.shadowBlur = 0;

    // scan node: rides the cursor when hovering, parks at the right edge otherwise
    const headNx = pInfluence > 0.02
      ? pXs * (1 - pInfluence) + pXs * pInfluence   // == pXs (kept explicit for clarity)
      : 1;
    const idx = Math.round((pInfluence > 0.02 ? pXs : 1) * steps);
    const head = yAt(Math.min(idx, steps), 1.5, 1.0, 0.0);
    ctx.fillStyle = sig;
    ctx.shadowColor = sig; ctx.shadowBlur = 12 + pInfluence * 10;
    ctx.beginPath(); ctx.arc(head.x, head.y, 2.4 + pInfluence * 1.6, 0, Math.PI * 2); ctx.fill();
    // faint guide line down to the baseline when hovering
    if (pInfluence > 0.05) {
      ctx.strokeStyle = withAlpha(dim, 0.25 * pInfluence);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(head.x, head.y); ctx.lineTo(head.x, mid); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    raf = requestAnimationFrame(draw);
  }

  // pulse the signal on demand (e.g. when navigating)
  function pulse() {
    target = 1.0;
    energy = Math.max(energy, 0.85);
  }

  // pointer wiring — uses the canvas's own box so x/y map to the trace
  function onMove(e) {
    const r = canvas.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
    pX = Math.max(0, Math.min(1, cx / r.width));
    pY = Math.max(-1, Math.min(1, (cy / r.height) * 2 - 1));
    pTarget = 1;
  }
  function onLeave() { pTarget = 0; }

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerenter', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('touchmove', onMove, { passive: true });
  canvas.addEventListener('touchend', onLeave);
  canvas.style.cursor = 'crosshair';
  canvas.style.touchAction = 'none';

  resize();
  window.addEventListener('resize', resize);
  draw();

  return { pulse, resize };
}
