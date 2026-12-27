import React, { useEffect, useRef, useState } from 'react';
import { BridgeTrainerController } from './neuralBridge';

const TRAJECTORY_H = 20;
const OPENED_REWARDS = [
  0.24, 0.31, 0.19, 0.44, 0.38,
  0.56, 0.41, 0.35, 0.62, 0.48,
  0.51, 0.72, 0.59, 0.45, 0.66,
  0.63, 0.74, 0.61, 0.55, 0.68,
];

function bestSoFarSeries(rewards = OPENED_REWARDS) {
  let best = 0;
  return rewards.map((r) => {
    best = Math.max(best, r);
    return best;
  });
}

function computeForecastAt(t, cStep, H = TRAJECTORY_H) {
  const bestSeries = bestSoFarSeries();
  const idx = Math.max(0, Math.min(H - 1, t - 1));
  const bt = bestSeries[idx];
  const headroom = Math.max(0.01, 1 - bt);
  const Ht = Math.max(1, H - t + 1);
  const hBar = (Ht + 1) / 2;
  const fracLeft = (H - t) / (H - 1);

  const p0 = Math.max(0.14, Math.min(0.92, 0.16 + 0.56 * (1 - fracLeft) + 0.28 * (bt - 0.24)));
  const pInt = 1 - p0;
  const mRel = Math.max(0.12, Math.min(0.58, 0.18 + 0.34 * fracLeft));
  const kappa = 4.2 + 3.0 * (1 - fracLeft);
  const alpha = mRel * kappa;
  const beta = (1 - mRel) * kappa;
  const mu = pInt * mRel * headroom;
  const threshold = cStep * hBar;
  const stop = mu <= threshold;

  return {
    t, bt, headroom, Ht, hBar, p0, pInt, mRel, alpha, beta, mu, threshold, stop, bestSeries,
  };
}

function logGamma(z) {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  let zn = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i += 1) x += p[i] / (zn + i);
  const w = zn + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zn + 0.5) * Math.log(w) - w + Math.log(x);
}

function betaPdf(u, a, b) {
  if (u <= 0.002 || u >= 0.998) return 0;
  const logB = logGamma(a) + logGamma(b) - logGamma(a + b);
  return Math.exp((a - 1) * Math.log(u) + (b - 1) * Math.log(1 - u) - logB);
}

function fastmaxKernel(x, p) {
  return p === 1 ? 1 + x : 1 + x + 0.5 * x * x;
}

function fastFlopsPerHead(N, D, p) {
  const std = 2 * N * N * D;
  const fast = p === 1
    ? 4 * N * D * D + 2 * N * D
    : 2 * N * D * D * (D + 1) + 4 * N * D * D;
  const crossoverN = p === 1
    ? 2 * D + 1
    : D * (D + 1) + 2 * D;
  const stdMemMB = (2 * N * N) / (1024 * 1024);
  return {
    std, fast, speedup: std / fast, crossoverN, stdMemMB,
  };
}

function fmtMem(mb) {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(0)} MB`;
  return `${(mb * 1024).toFixed(0)} KB`;
}

export function bindScrub(el, {
  get, set, min, max, step, pxPerStep = 14,
}) {
  let startX = 0;
  let startVal = 0;
  let moved = false;

  const clampStep = (v) => {
    const snapped = Math.round(v / step) * step;
    const clamped = Math.min(max, Math.max(min, snapped));
    return Number(clamped.toFixed(5));
  };

  const onDown = (e) => {
    e.preventDefault();
    startX = e.clientX;
    startVal = get();
    moved = false;
    el.classList.add('scrubbing');
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
  };

  const onMove = (e) => {
    if (!el.hasPointerCapture || !el.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 2) moved = true;
    const next = clampStep(startVal + (dx / pxPerStep) * step);
    if (next !== get()) set(next);
  };

  const onUp = (e) => {
    el.classList.remove('scrubbing');
    if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    if (!moved) {
      const cur = get();
      const next = cur + step > max ? min : clampStep(cur + step);
      set(next);
    }
  };

  const onCancel = () => el.classList.remove('scrubbing');

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      set(clampStep(get() + step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      set(clampStep(get() - step));
    }
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onCancel);
  el.addEventListener('keydown', onKeyDown);

  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    el.removeEventListener('keydown', onKeyDown);
  };
}

function ScrubNumber({
  value, onChange, min, max, step, pxPerStep, children,
}) {
  const ref = useRef(null);
  const valRef = useRef(value);
  const cbRef = useRef(onChange);
  valRef.current = value;
  cbRef.current = onChange;

  useEffect(() => {
    if (!ref.current) return undefined;
    return bindScrub(ref.current, {
      get: () => valRef.current,
      set: (v) => cbRef.current(v),
      min,
      max,
      step,
      pxPerStep,
    });
  }, [min, max, step, pxPerStep]);

  return (
    <span className="scrub" role="spinbutton" tabIndex={0} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} ref={ref}>
      {children}
    </span>
  );
}

export function ForecastPlate() {
  const [stepT, setStepT] = useState(6);
  const [cStep, setCStep] = useState(0.008);
  const canvasRef = useRef(null);
  const fc = computeForecastAt(stepT, cStep);

  useEffect(() => {
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = cv.getBoundingClientRect();
      if (rect.width < 20) return;
      const H = 172;
      cv.width = Math.round(rect.width * dpr);
      cv.height = Math.round(H * dpr);
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = rect.width;

      const lX0 = 30;
      const lW = W * 0.5;
      const pTop = 26;
      const pBot = H - 28;
      const pH = pBot - pTop;
      const xOfStep = (s) => lX0 + ((s - 1) / (TRAJECTORY_H - 1)) * lW;
      const yOfVal = (v) => pBot - Math.max(0, Math.min(1, v)) * pH;

      ctx.strokeStyle = 'rgba(72, 58, 39, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(lX0, pBot);
      ctx.lineTo(lX0 + lW, pBot);
      ctx.moveTo(lX0, pTop);
      ctx.lineTo(lX0, pBot);
      ctx.stroke();

      ctx.font = '10px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#81786a';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      [0, 0.5, 1].forEach((v) => ctx.fillText(v === 0 ? '0' : v === 1 ? '1' : '.5', lX0 - 5, yOfVal(v)));

      OPENED_REWARDS.forEach((r, i) => {
        const s = i + 1;
        const past = s <= fc.t;
        ctx.beginPath();
        ctx.arc(xOfStep(s), yOfVal(r), past ? 2.6 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = past ? 'rgba(44, 95, 124, 0.42)' : 'rgba(129, 120, 106, 0.25)';
        ctx.fill();
      });

      const drawBestPath = (startIdx, endIdx, stroke, dash) => {
        ctx.beginPath();
        ctx.setLineDash(dash);
        for (let i = startIdx; i <= endIdx; i += 1) {
          const x = xOfStep(i + 1);
          const y = yOfVal(fc.bestSeries[i]);
          if (i === startIdx) ctx.moveTo(x, y);
          else {
            ctx.lineTo(x, yOfVal(fc.bestSeries[i - 1]));
            ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = dash.length ? 1.3 : 2.0;
        ctx.stroke();
        ctx.setLineDash([]);
      };
      drawBestPath(0, fc.t - 1, '#2c5f7c', []);
      if (fc.t < TRAJECTORY_H) {
        drawBestPath(
          fc.t - 1,
          TRAJECTORY_H - 1,
          fc.stop ? 'rgba(129, 120, 106, 0.35)' : 'rgba(44, 95, 124, 0.45)',
          [3.5, 3],
        );
      }

      const curX = xOfStep(fc.t);
      const curY = yOfVal(fc.bt);
      ctx.beginPath();
      ctx.setLineDash([2.5, 2.5]);
      ctx.moveTo(curX, pTop);
      ctx.lineTo(curX, pBot);
      ctx.strokeStyle = 'rgba(125, 57, 47, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(curX, curY, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = fc.stop ? '#7d392f' : '#2c5f7c';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.font = 'italic 11.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#181611';
      ctx.fillText('best reward seen so far (bₜ)', lX0, pTop - 13);
      ctx.textAlign = 'center';
      ctx.font = '10px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#81786a';
      ctx.fillText(`step t = ${fc.t} of ${TRAJECTORY_H}`, lX0 + lW / 2, pBot + 16);

      const rX0 = lX0 + lW + W * 0.09;
      const rW = Math.max(120, W - rX0 - 10);
      const xOfDelta = (d) => rX0 + Math.max(0, Math.min(1, d)) * rW;

      ctx.strokeStyle = 'rgba(72, 58, 39, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(rX0, pBot);
      ctx.lineTo(rX0 + rW, pBot);
      ctx.stroke();

      const boundX = xOfDelta(fc.headroom);
      if (fc.headroom < 0.99) {
        ctx.fillStyle = 'rgba(72, 58, 39, 0.055)';
        ctx.fillRect(boundX, pTop + 4, (rX0 + rW) - boundX, pH - 4);
        ctx.beginPath();
        ctx.setLineDash([2, 2.5]);
        ctx.moveTo(boundX, pTop + 4);
        ctx.lineTo(boundX, pBot);
        ctx.strokeStyle = 'rgba(72, 58, 39, 0.35)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const spikeH = fc.p0 * (pH * 0.84);
      ctx.beginPath();
      ctx.moveTo(rX0 + 2, pBot);
      ctx.lineTo(rX0 + 2, pBot - spikeH);
      ctx.strokeStyle = '#7d392f';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rX0 + 2, pBot - spikeH, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#7d392f';
      ctx.fill();

      const samples = 64;
      let maxPdf = 0;
      const vals = [];
      for (let i = 1; i < samples; i += 1) {
        const u = i / samples;
        const d = u * fc.headroom;
        const density = fc.pInt * betaPdf(u, fc.alpha, fc.beta);
        vals.push({ x: xOfDelta(d), val: density });
        if (density > maxPdf) maxPdf = density;
      }
      const pdfScale = maxPdf > 0 ? Math.min(28, (pH * 0.62) / maxPdf) : 0;

      ctx.beginPath();
      ctx.moveTo(rX0 + 2, pBot);
      vals.forEach((pt) => ctx.lineTo(pt.x, pBot - pt.val * pdfScale));
      ctx.lineTo(boundX, pBot);
      ctx.closePath();
      ctx.fillStyle = 'rgba(44, 95, 124, 0.16)';
      ctx.fill();

      ctx.beginPath();
      vals.forEach((pt, i) => {
        const y = pBot - pt.val * pdfScale;
        if (i === 0) ctx.moveTo(pt.x, y);
        else ctx.lineTo(pt.x, y);
      });
      ctx.strokeStyle = '#2c5f7c';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      const muX = xOfDelta(fc.mu);
      const thrX = xOfDelta(Math.min(1, fc.threshold));

      ctx.beginPath();
      ctx.moveTo(muX, pBot);
      ctx.lineTo(muX, pTop + 16);
      ctx.strokeStyle = '#2c5f7c';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([3, 2.5]);
      ctx.moveTo(thrX, pBot);
      ctx.lineTo(thrX, pTop + 16);
      ctx.strokeStyle = '#7d392f';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = 'italic 11.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#181611';
      ctx.textAlign = 'left';
      ctx.fillText('predicted upside Δₜ (Hurdle-Beta)', rX0, pTop - 13);

      ctx.font = '9.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#7d392f';
      ctx.textAlign = 'left';
      ctx.fillText(`p₀=${Math.round(fc.p0 * 100)}%`, rX0 + 8, Math.max(pTop + 10, pBot - spikeH - 7));

      ctx.textAlign = 'center';
      ctx.fillStyle = '#2c5f7c';
      ctx.fillText(`μ̂=${fc.mu.toFixed(2)}`, muX, pTop + 10);
      ctx.fillStyle = '#81786a';
      ctx.fillText('0', rX0 + 2, pBot + 16);
      ctx.fillText(`1−bₜ=${fc.headroom.toFixed(2)}`, Math.min(rX0 + rW - 18, Math.max(rX0 + 36, boundX)), pBot + 16);
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [fc]);

  return (
    <div className="plate open">
      <canvas className="plate-canvas" ref={canvasRef} style={{ height: '172px' }} />
      <p className="plate-caption">
        At step{' '}
        <ScrubNumber value={stepT} onChange={setStepT} min={1} max={TRAJECTORY_H} step={1} pxPerStep={14}>
          {stepT}
        </ScrubNumber>{' '}
        (best seen <strong>{fc.bt.toFixed(2)}</strong>), expected remaining gain is{' '}
        <strong className="sl">+{fc.mu.toFixed(2)}</strong> at step cost{' '}
        <ScrubNumber value={cStep} onChange={setCStep} min={0.001} max={0.03} step={0.001} pxPerStep={6}>
          {cStep.toFixed(3)}
        </ScrubNumber>{' '}
        → <strong className={fc.stop ? 'acc' : 'sl'}>{fc.stop ? 'stop & commit' : 'keep searching'}</strong>.
      </p>
      <div className="plate-sub">
        <span>illustrative trajectory · Hurdle-Beta stopping rule (§5.3) · paper Table 5: ρ = 0.85 WebShop, 0.69 Paper Search vs 0.10 prompted LLM</span>
        <span>drag or click underlined numbers</span>
      </div>
    </div>
  );
}

export function FastPlate() {
  const [N, setN] = useState(8192);
  const [D, setD] = useState(32);
  const [p, setP] = useState(2);
  const canvasRef = useRef(null);
  const res = fastFlopsPerHead(N, D, p);

  useEffect(() => {
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = cv.getBoundingClientRect();
      if (rect.width < 20) return;
      const H = 172;
      cv.width = Math.round(rect.width * dpr);
      cv.height = Math.round(H * dpr);
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = rect.width;

      const pTop = 26;
      const pBot = H - 28;
      const pH = pBot - pTop;

      const lX0 = 26;
      const lW = W * 0.4;
      const xOfK = (x) => lX0 + ((x + 1) / 2) * lW;
      const yMaxK = 2.8;
      const yOfK = (y) => pBot - (Math.max(0, Math.min(yMaxK, y)) / yMaxK) * pH;

      ctx.strokeStyle = 'rgba(72, 58, 39, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(lX0, pBot);
      ctx.lineTo(lX0 + lW, pBot);
      ctx.moveTo(lX0, pTop);
      ctx.lineTo(lX0, pBot);
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= 50; i += 1) {
        const x = -1 + (i / 50) * 2;
        const y = yOfK(Math.exp(x));
        if (i === 0) ctx.moveTo(xOfK(x), y);
        else ctx.lineTo(xOfK(x), y);
      }
      ctx.strokeStyle = '#7d392f';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([4, 2.5]);
      for (let i = 0; i <= 50; i += 1) {
        const x = -1 + (i / 50) * 2;
        const y = yOfK(fastmaxKernel(x, p));
        if (i === 0) ctx.moveTo(xOfK(x), y);
        else ctx.lineTo(xOfK(x), y);
      }
      ctx.strokeStyle = '#2c5f7c';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = 'italic 11.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#181611';
      ctx.textAlign = 'left';
      ctx.fillText(`exp(x) vs Fastmax (p=${p})`, lX0, pTop - 13);

      ctx.font = '9.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#81786a';
      ctx.textAlign = 'center';
      ctx.fillText('-1', lX0, pBot + 14);
      ctx.fillText('q̂·k̂', lX0 + lW / 2, pBot + 16);
      ctx.fillText('+1', lX0 + lW, pBot + 14);

      ctx.textAlign = 'left';
      ctx.font = '10px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#7d392f';
      ctx.fillText('— exp(x)', lX0 + 8, pTop + 12);
      ctx.fillStyle = '#2c5f7c';
      ctx.fillText(p === 1 ? '-- 1+x' : '-- 1+x+x²/2', lX0 + 8, pTop + 26);

      const rX0 = lX0 + lW + W * 0.09;
      const rW = Math.max(140, W - rX0 - 12);
      const minLogN = Math.log10(128);
      const maxLogN = Math.log10(32768);
      const minLogF = Math.log10(fastFlopsPerHead(128, D, 1).std * 0.6);
      const maxLogF = Math.log10(fastFlopsPerHead(32768, D, 2).std * 1.4);

      const xOfN = (n) => rX0 + ((Math.log10(n) - minLogN) / (maxLogN - minLogN)) * rW;
      const yOfF = (f) => pBot - ((Math.log10(f) - minLogF) / (maxLogF - minLogF)) * pH;

      ctx.strokeStyle = 'rgba(72, 58, 39, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(rX0, pBot);
      ctx.lineTo(rX0 + rW, pBot);
      ctx.moveTo(rX0, pTop);
      ctx.lineTo(rX0, pBot);
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const n = Math.pow(10, minLogN + (i / 40) * (maxLogN - minLogN));
        const { std } = fastFlopsPerHead(n, D, p);
        const y = yOfF(std);
        if (i === 0) ctx.moveTo(xOfN(n), y);
        else ctx.lineTo(xOfN(n), y);
      }
      ctx.strokeStyle = '#7d392f';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const n = Math.pow(10, minLogN + (i / 40) * (maxLogN - minLogN));
        const { fast } = fastFlopsPerHead(n, D, p);
        const y = yOfF(fast);
        if (i === 0) ctx.moveTo(xOfN(n), y);
        else ctx.lineTo(xOfN(n), y);
      }
      ctx.strokeStyle = '#2c5f7c';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      if (res.crossoverN >= 128 && res.crossoverN <= 32768) {
        const cx = xOfN(res.crossoverN);
        const cy = yOfF(fastFlopsPerHead(res.crossoverN, D, p).std);
        ctx.beginPath();
        ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#f0eee6';
        ctx.strokeStyle = '#696257';
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();
        ctx.font = '9.5px "Source Serif 4", Georgia, serif';
        ctx.fillStyle = '#696257';
        ctx.textAlign = 'center';
        ctx.fillText(`N*=${res.crossoverN.toLocaleString()}`, cx, cy - 10);
      }

      const nx = xOfN(N);
      ctx.beginPath();
      ctx.setLineDash([2.5, 2.5]);
      ctx.moveTo(nx, pTop + 8);
      ctx.lineTo(nx, pBot);
      ctx.strokeStyle = 'rgba(44, 95, 124, 0.5)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(nx, yOfF(res.fast), 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#2c5f7c';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(nx, yOfF(res.std), 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#7d392f';
      ctx.fill();

      ctx.font = 'italic 11.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#181611';
      ctx.textAlign = 'left';
      ctx.fillText('compute scaling: O(N²D) vs O(NDᵖ⁺¹)', rX0, pTop - 13);

      ctx.font = '9.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = '#81786a';
      ctx.textAlign = 'center';
      ctx.fillText('128', rX0 + 8, pBot + 14);
      ctx.fillText('tokens N (log scale)', rX0 + rW / 2, pBot + 16);
      ctx.fillText('32k', rX0 + rW - 10, pBot + 14);
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [N, D, p, res.crossoverN, res.fast, res.std]);

  return (
    <div className="plate open">
      <canvas className="plate-canvas" ref={canvasRef} style={{ height: '172px' }} />
      <p className="plate-caption">
        Degree-
        <ScrubNumber value={p} onChange={setP} min={1} max={2} step={1} pxPerStep={20}>
          {p}
        </ScrubNumber>{' '}
        Taylor Fastmax skips the N×N matrix (<strong>{fmtMem(res.stdMemMB)}</strong> saved at{' '}
        <ScrubNumber value={N} onChange={setN} min={256} max={32768} step={256} pxPerStep={4}>
          {N.toLocaleString()}
        </ScrubNumber>{' '}
        tokens, head dim{' '}
        <ScrubNumber value={D} onChange={setD} min={16} max={64} step={16} pxPerStep={18}>
          {D}
        </ScrubNumber>
        ) —{' '}
        <span className={res.speedup >= 1 ? 'sl' : 'acc'}>
          {res.speedup >= 1
            ? `${res.speedup.toFixed(res.speedup >= 10 ? 1 : 2)}× fewer ops`
            : `${(1 / res.speedup).toFixed(2)}× more ops`}
        </span>
        , breaking even at N* = <strong>{res.crossoverN.toLocaleString()}</strong>.
      </p>
      <div className="plate-sub">
        <span>theoretical FLOPs per head · arXiv:2402.07901 (FMM/IFGT-inspired factorizable attention)</span>
        <span>drag or click p (1↔2), N, or D</span>
      </div>
    </div>
  );
}

export function NeuralBridgeMount({ mode, onClose }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ctrl = new BridgeTrainerController(el, {
      mode,
      bindScrub,
      onClose: () => {
        if (closeRef.current) closeRef.current();
      },
      publicUrl: process.env.PUBLIC_URL || '',
    });
    return () => ctrl.dispose();
  }, [mode]);

  return <div ref={ref} style={mode === 'relearn' ? { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' } : undefined} />;
}
