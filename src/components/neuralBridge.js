// Pure-JS Fourier-Feature Coordinate MLP (3,243 trainable params) trained live via Adam.
// Zero dependencies, zero downloads. Targets:
//   bridge | graphite | tide pools | draw (live strokes) | your photo (local only)

export class FourierMLP {
  constructor(nFreq = 18, h1 = 40, h2 = 40, sigma = 3.2) {
    this.nFreq = nFreq;
    this.inDim = nFreq * 2;
    this.h1 = h1;
    this.h2 = h2;
    this.sigma = sigma;

    this.BBase = new Float32Array(nFreq * 2);
    for (let i = 0; i < nFreq * 2; i += 1) this.BBase[i] = randn();

    this.W1 = new Float32Array(h1 * this.inDim);
    this.b1 = new Float32Array(h1);
    this.W2 = new Float32Array(h2 * h1);
    this.b2 = new Float32Array(h2);
    this.W3 = new Float32Array(3 * h2);
    this.b3 = new Float32Array(3);

    this.params = [this.W1, this.b1, this.W2, this.b2, this.W3, this.b3];
    this.grads = this.params.map((p) => new Float32Array(p.length));
    this.m = this.params.map((p) => new Float32Array(p.length));
    this.v = this.params.map((p) => new Float32Array(p.length));
    this.paramCount = this.params.reduce((s, p) => s + p.length, 0);

    this.a1 = new Float32Array(h1);
    this.a2 = new Float32Array(h2);
    this.d3 = new Float32Array(3);
    this.d2 = new Float32Array(h2);
    this.d1 = new Float32Array(h1);

    this.resetWeights();
  }

  resetWeights() {
    initXavier(this.W1, this.inDim, this.h1);
    this.b1.fill(0);
    initXavier(this.W2, this.h1, this.h2);
    this.b2.fill(0);
    initXavier(this.W3, this.h2, 3);
    this.b3.fill(0);
    this.m.forEach((a) => a.fill(0));
    this.v.forEach((a) => a.fill(0));
    this.t = 0;
  }

  encodeGrid(gridW, gridH) {
    const N = gridW * gridH;
    const feats = new Float32Array(N * this.inDim);
    const twoPiSigma = 2 * Math.PI * this.sigma;
    let p = 0;
    for (let y = 0; y < gridH; y += 1) {
      const ny = (y + 0.5) / gridH - 0.5;
      for (let x = 0; x < gridW; x += 1) {
        const nx = (x + 0.5) / gridW - 0.5;
        for (let k = 0; k < this.nFreq; k += 1) {
          const ang = twoPiSigma * (this.BBase[k * 2] * nx + this.BBase[k * 2 + 1] * ny);
          feats[p + k] = Math.sin(ang);
          feats[p + this.nFreq + k] = Math.cos(ang);
        }
        p += this.inDim;
      }
    }
    return feats;
  }

  trainBatch(feats, targets, batchSize, lr = 0.012) {
    const {
      inDim, h1, h2, W1, b1, W2, b2, W3, b3, a1, a2, d1, d2, d3,
    } = this;
    const [gW1, gb1, gW2, gb2, gW3, gb3] = this.grads;
    gW1.fill(0);
    gb1.fill(0);
    gW2.fill(0);
    gb2.fill(0);
    gW3.fill(0);
    gb3.fill(0);

    const N = targets.length / 3;
    const invBatch = 1 / batchSize;
    let lossSum = 0;

    for (let s = 0; s < batchSize; s += 1) {
      const idx = Math.floor(Math.random() * N);
      const fOff = idx * inDim;
      const tOff = idx * 3;

      for (let i = 0; i < h1; i += 1) {
        let z = b1[i];
        const wOff = i * inDim;
        for (let j = 0; j < inDim; j += 1) z += W1[wOff + j] * feats[fOff + j];
        a1[i] = Math.tanh(z);
      }

      for (let i = 0; i < h2; i += 1) {
        let z = b2[i];
        const wOff = i * h1;
        for (let j = 0; j < h1; j += 1) z += W2[wOff + j] * a1[j];
        a2[i] = Math.tanh(z);
      }

      for (let i = 0; i < 3; i += 1) {
        let z = b3[i];
        const wOff = i * h2;
        for (let j = 0; j < h2; j += 1) z += W3[wOff + j] * a2[j];
        const y = Math.tanh(z);
        const err = y - targets[tOff + i];
        lossSum += err * err;
        d3[i] = (2 / 3) * err * (1 - y * y);
      }

      d2.fill(0);
      for (let i = 0; i < 3; i += 1) {
        const di = d3[i];
        gb3[i] += di;
        const wOff = i * h2;
        for (let j = 0; j < h2; j += 1) {
          gW3[wOff + j] += di * a2[j];
          d2[j] += di * W3[wOff + j];
        }
      }

      d1.fill(0);
      for (let i = 0; i < h2; i += 1) {
        const di = d2[i] * (1 - a2[i] * a2[i]);
        gb2[i] += di;
        const wOff = i * h1;
        for (let j = 0; j < h1; j += 1) {
          gW2[wOff + j] += di * a1[j];
          d1[j] += di * W2[wOff + j];
        }
      }

      for (let i = 0; i < h1; i += 1) {
        const di = d1[i] * (1 - a1[i] * a1[i]);
        gb1[i] += di;
        const wOff = i * inDim;
        for (let j = 0; j < inDim; j += 1) gW1[wOff + j] += di * feats[fOff + j];
      }
    }

    this.t += 1;
    const b1A = 0.9;
    const b2A = 0.999;
    const eps = 1e-8;
    const bc1 = 1 - Math.pow(b1A, this.t);
    const bc2 = 1 - Math.pow(b2A, this.t);
    const stepLr = (lr * Math.sqrt(bc2)) / bc1;

    for (let k = 0; k < this.params.length; k += 1) {
      const p = this.params[k];
      const g = this.grads[k];
      const m = this.m[k];
      const v = this.v[k];
      for (let i = 0; i < p.length; i += 1) {
        const gi = g[i] * invBatch;
        const mi = b1A * m[i] + (1 - b1A) * gi;
        const vi = b2A * v[i] + (1 - b2A) * gi * gi;
        m[i] = mi;
        v[i] = vi;
        p[i] -= (stepLr * mi) / (Math.sqrt(vi) + eps);
      }
    }

    return (lossSum / (batchSize * 3)) * 0.25;
  }

  renderIntoImageData(feats, imageData) {
    const {
      inDim, h1, h2, W1, b1, W2, b2, W3, b3, a1, a2,
    } = this;
    const { data } = imageData;
    const N = data.length / 4;
    for (let idx = 0; idx < N; idx += 1) {
      const fOff = idx * inDim;
      for (let i = 0; i < h1; i += 1) {
        let z = b1[i];
        const wOff = i * inDim;
        for (let j = 0; j < inDim; j += 1) z += W1[wOff + j] * feats[fOff + j];
        a1[i] = Math.tanh(z);
      }
      for (let i = 0; i < h2; i += 1) {
        let z = b2[i];
        const wOff = i * h1;
        for (let j = 0; j < h1; j += 1) z += W2[wOff + j] * a1[j];
        a2[i] = Math.tanh(z);
      }
      const pOff = idx * 4;
      for (let i = 0; i < 3; i += 1) {
        let z = b3[i];
        const wOff = i * h2;
        for (let j = 0; j < h2; j += 1) z += W3[wOff + j] * a2[j];
        const val = (Math.tanh(z) * 0.5 + 0.5) * 255;
        data[pOff + i] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
      data[pOff + 3] = 255;
    }
  }
}

function randn() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function initXavier(arr, fanIn, fanOut) {
  const s = Math.sqrt(2 / (fanIn + fanOut));
  for (let i = 0; i < arr.length; i += 1) arr[i] = randn() * s;
}

function drawCover(ctx, img, dstW, dstH, y0 = 0, y1 = 1) {
  const srcW = img.naturalWidth;
  const subY = img.naturalHeight * y0;
  const subH = img.naturalHeight * (y1 - y0);
  const srcAspect = srcW / subH;
  const dstAspect = dstW / dstH;
  let sx = 0;
  let sy = subY;
  let sw = srcW;
  let sh = subH;
  if (srcAspect > dstAspect) {
    sw = subH * dstAspect;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / dstAspect;
    sy = subY + (subH - sh) * 0.5;
  }
  ctx.clearRect(0, 0, dstW, dstH);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dstW, dstH);
}

function getImageTargets(publicUrl) {
  const base = publicUrl || '';
  return {
    bridge: {
      label: 'bridge',
      phrase: 'paint this bridge',
      src: `${base}/art/san-francisco/pigment.webp`,
      y0: 0.14,
      y1: 0.62,
    },
    graphite: {
      label: 'graphite',
      phrase: 'sketch this bridge in graphite',
      src: `${base}/art/san-francisco/graphite.webp`,
      y0: 0.14,
      y1: 0.62,
    },
    tidepools: {
      label: 'tide pools',
      phrase: 'paint the coastal tide pools',
      src: `${base}/art/san-francisco/pigment.webp`,
      y0: 0.56,
      y1: 1.0,
    },
  };
}

export class BridgeTrainerController {
  constructor(mountEl, {
    mode = 'colophon',
    bindScrub,
    onClose,
    publicUrl = '',
  } = {}) {
    this.mountEl = mountEl;
    this.mode = mode;
    this.bindScrub = bindScrub;
    this.onClose = onClose;
    this.imageTargets = getImageTargets(publicUrl);

    this.gw = 84;
    this.gh = 60;
    this.dispW = mode === 'relearn' ? 840 : 680;
    this.dispH = Math.round(this.dispW * (this.gh / this.gw));

    this.sigma = 3.2;
    this.lr = 0.012;
    this.targetKey = 'bridge';
    this.running = false;
    this.disposed = false;
    this.isDrawing = false;
    this.hasStrokes = false;
    this.lastPt = null;
    this.rafId = 0;
    this.lossHistory = [];
    this.lastLoss = 0;
    this.emaLoss = 0;
    this.imageCache = new Map();

    this.mlp = new FourierMLP(18, 40, 40, this.sigma);
    this.feats = this.mlp.encodeGrid(this.gw, this.gh);
    this.targets = new Float32Array(this.gw * this.gh * 3);

    this.off = document.createElement('canvas');
    this.off.width = this.gw;
    this.off.height = this.gh;
    this.offCtx = this.off.getContext('2d');

    this.targetCanvas = document.createElement('canvas');
    this.targetCanvas.width = this.gw;
    this.targetCanvas.height = this.gh;
    this.targetCtx = this.targetCanvas.getContext('2d');

    this.imgData = this.offCtx.createImageData(this.gw, this.gh);

    this.onVisibilityChange = () => {
      if (document.hidden && this.running) this.pause();
    };
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.buildDOM();
    this.ready = this.setImageTarget('bridge').then(() => {
      if (this.disposed) return;
      this.renderFrame();
      this.start();
    });
  }

  dispose() {
    this.disposed = true;
    this.pause();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  captionForTarget() {
    const n = this.mlp.paramCount.toLocaleString();
    if (this.targetKey === 'draw') {
      return `Draw directly on the canvas — a ${n}-weight neural net learns your strokes live from scratch.`;
    }
    if (this.targetKey === 'upload') {
      return `A ${n}-weight neural net training live on your local photo (never leaves this tab).`;
    }
    const phrase = this.imageTargets[this.targetKey]?.phrase || 'paint this image';
    return `A ${n}-weight neural net training live in your browser from random noise to ${phrase}.`;
  }

  buildDOM() {
    const closeLink = this.mode === 'relearn'
      ? '<span class="sep">·</span><button type="button" class="quiet-link" data-act="close">close</button>'
      : '';
    const pauseLink = this.mode === 'colophon'
      ? '<span class="sep">·</span><button type="button" class="quiet-link" data-act="pause">pause</button>'
      : '';

    this.mountEl.innerHTML = `
      <canvas class="feathered-canvas" width="${this.dispW}" height="${this.dispH}"></canvas>
      <div class="neural-caption" data-el="caption">${this.captionForTarget()}</div>
      <div class="neural-line">
        <span class="neural-meta">
          <span>step <strong data-el="step">0</strong></span>
          <span class="sep" style="margin:0;">·</span>
          <span><strong data-el="psnr">—</strong></span>
          <svg class="mini-spark" data-el="spark" viewBox="0 0 44 12" preserveAspectRatio="none"></svg>
        </span>
        <span class="neural-controls">
          <span>detail (σ) <span class="scrub" tabindex="0" data-el="sigma">${this.sigma.toFixed(1)}</span></span>
          <span class="sep">·</span>
          <button type="button" class="quiet-link active" data-target="bridge">bridge</button>
          <span class="sep">·</span>
          <button type="button" class="quiet-link" data-target="graphite">graphite</button>
          <span class="sep">·</span>
          <button type="button" class="quiet-link" data-target="tidepools">tide pools</button>
          <span class="sep">·</span>
          <button type="button" class="quiet-link" data-target="draw">draw</button>
          <span class="sep">·</span>
          <button type="button" class="quiet-link" data-target="upload">your photo</button>
          <input type="file" accept="image/*" hidden data-el="fileInput" />
          <span class="sep">·</span>
          <button type="button" class="quiet-link" data-act="reset">reset</button>
          <span class="sep" data-el="clearSep" style="display:none;">·</span>
          <button type="button" class="quiet-link" data-act="clear" style="display:none;">clear</button>
          ${pauseLink}
          ${closeLink}
        </span>
      </div>
    `;

    this.canvas = this.mountEl.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';

    this.captionEl = this.mountEl.querySelector('[data-el="caption"]');
    this.stepEl = this.mountEl.querySelector('[data-el="step"]');
    this.psnrEl = this.mountEl.querySelector('[data-el="psnr"]');
    this.sparkEl = this.mountEl.querySelector('[data-el="spark"]');
    this.sigmaEl = this.mountEl.querySelector('[data-el="sigma"]');
    this.fileInput = this.mountEl.querySelector('[data-el="fileInput"]');
    this.pauseBtn = this.mountEl.querySelector('[data-act="pause"]');
    this.resetBtn = this.mountEl.querySelector('[data-act="reset"]');
    this.clearBtn = this.mountEl.querySelector('[data-act="clear"]');
    this.clearSep = this.mountEl.querySelector('[data-el="clearSep"]');

    if (this.bindScrub) {
      this.bindScrub(this.sigmaEl, {
        get: () => this.sigma,
        set: (v) => {
          this.sigma = v;
          this.sigmaEl.textContent = v.toFixed(1);
          this.mlp.sigma = v;
          this.feats = this.mlp.encodeGrid(this.gw, this.gh);
          if (this.targetKey === 'draw' && !this.hasStrokes) {
            this.enterDrawMode();
            return;
          }
          this.restartWeights();
        },
        min: 0.8,
        max: 9.0,
        step: 0.2,
        pxPerStep: 14,
      });
    }

    this.mountEl.querySelectorAll('[data-target]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const key = btn.dataset.target;
        if (key === 'upload') {
          this.fileInput.click();
          return;
        }
        this.activateTargetButton(key);
        if (key === 'draw') {
          this.enterDrawMode();
        } else {
          await this.setImageTarget(key);
          if (!this.disposed) this.restartWeights();
        }
      });
    });

    this.fileInput.addEventListener('change', () => {
      const file = this.fileInput.files && this.fileInput.files[0];
      if (file) this.loadLocalFile(file);
      this.fileInput.value = '';
    });

    this.canvas.addEventListener('dragover', (e) => e.preventDefault());
    this.canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) this.loadLocalFile(file);
    });

    const canvasPt = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * this.gw,
        y: ((e.clientY - r.top) / r.height) * this.gh,
      };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.targetKey !== 'draw') return;
      this.isDrawing = true;
      this.lastPt = canvasPt(e);
      if (this.canvas.setPointerCapture) this.canvas.setPointerCapture(e.pointerId);
      this.paintStroke(this.lastPt, this.lastPt);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing || this.targetKey !== 'draw') return;
      const pt = canvasPt(e);
      this.paintStroke(this.lastPt, pt);
      this.lastPt = pt;
    });

    const endDraw = (e) => {
      this.isDrawing = false;
      this.lastPt = null;
      if (this.canvas.hasPointerCapture && this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    };
    this.canvas.addEventListener('pointerup', endDraw);
    this.canvas.addEventListener('pointercancel', endDraw);

    this.resetBtn.addEventListener('click', () => {
      if (this.targetKey === 'draw' && !this.hasStrokes) {
        this.enterDrawMode();
        return;
      }
      this.restartWeights();
    });

    this.clearBtn.addEventListener('click', () => {
      this.enterDrawMode();
    });

    if (this.pauseBtn) {
      this.pauseBtn.addEventListener('click', () => {
        if (this.running) this.pause();
        else this.start();
      });
    }

    const closeBtn = this.mountEl.querySelector('[data-act="close"]');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.pause();
        if (this.onClose) this.onClose();
      });
    }
  }

  activateTargetButton(key) {
    this.targetKey = key;
    this.mountEl.querySelectorAll('[data-target]').forEach((b) => {
      b.classList.toggle('active', b.dataset.target === key);
    });
    const isDraw = key === 'draw';
    this.canvas.classList.toggle('drawing', isDraw);
    this.resetBtn.textContent = isDraw ? 'retrain' : 'reset';
    this.clearBtn.style.display = isDraw ? 'inline' : 'none';
    this.clearSep.style.display = isDraw ? 'inline' : 'none';
    this.captionEl.textContent = this.captionForTarget();
  }

  drawEmptyPrompt() {
    this.ctx.clearRect(0, 0, this.dispW, this.dispH);
    this.ctx.fillStyle = '#f0eee6';
    this.ctx.fillRect(0, 0, this.dispW, this.dispH);
    this.ctx.font = `italic ${Math.round(this.dispW * 0.025)}px "Source Serif 4", Georgia, serif`;
    this.ctx.fillStyle = 'rgba(105, 98, 87, 0.72)';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(
      'draw anything here — the neural net will learn it live',
      this.dispW / 2,
      this.dispH / 2,
    );
  }

  enterDrawMode() {
    this.pause();
    this.hasStrokes = false;
    this.targetCtx.fillStyle = '#f0eee6';
    this.targetCtx.fillRect(0, 0, this.gw, this.gh);
    this.syncTargetsFromCanvas();
    this.mlp.resetWeights();
    this.lossHistory = [];
    this.lastLoss = 0;
    this.emaLoss = 0;
    this.updateReadout();
    this.drawEmptyPrompt();
  }

  paintStroke(a, b) {
    if (!this.hasStrokes) {
      this.hasStrokes = true;
      this.mlp.resetWeights();
      this.lossHistory = [];
      this.lastLoss = 0;
      this.emaLoss = 0;
    }
    this.targetCtx.strokeStyle = '#7d392f';
    this.targetCtx.lineWidth = 3.4;
    this.targetCtx.lineCap = 'round';
    this.targetCtx.beginPath();
    this.targetCtx.moveTo(a.x, a.y);
    this.targetCtx.lineTo(b.x, b.y);
    this.targetCtx.stroke();
    this.syncTargetsFromCanvas();

    const sx = this.dispW / this.gw;
    const sy = this.dispH / this.gh;
    this.ctx.strokeStyle = 'rgba(125, 57, 47, 0.35)';
    this.ctx.lineWidth = 3.4 * sx;
    this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    this.ctx.moveTo(a.x * sx, a.y * sy);
    this.ctx.lineTo(b.x * sx, b.y * sy);
    this.ctx.stroke();

    if (!this.running) this.start();
  }

  syncTargetsFromCanvas() {
    const { data } = this.targetCtx.getImageData(0, 0, this.gw, this.gh);
    for (let i = 0; i < this.gw * this.gh; i += 1) {
      this.targets[i * 3] = (data[i * 4] / 255) * 2 - 1;
      this.targets[i * 3 + 1] = (data[i * 4 + 1] / 255) * 2 - 1;
      this.targets[i * 3 + 2] = (data[i * 4 + 2] / 255) * 2 - 1;
    }
  }

  restartWeights() {
    this.mlp.resetWeights();
    this.lossHistory = [];
    this.lastLoss = 0;
    this.emaLoss = 0;
    this.renderFrame();
    this.updateReadout();
    if (!this.running) this.start();
  }

  async loadImage(src) {
    if (this.imageCache.has(src)) return this.imageCache.get(src);
    const img = new Image();
    img.src = src;
    await img.decode();
    this.imageCache.set(src, img);
    return img;
  }

  async setImageTarget(key) {
    const spec = this.imageTargets[key];
    if (!spec) return;
    this.activateTargetButton(key);
    const img = await this.loadImage(spec.src);
    if (this.disposed) return;
    drawCover(this.targetCtx, img, this.gw, this.gh, spec.y0, spec.y1);
    this.syncTargetsFromCanvas();
  }

  async loadLocalFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (this.disposed) return;
      this.activateTargetButton('upload');
      drawCover(this.targetCtx, img, this.gw, this.gh, 0, 1);
      this.syncTargetsFromCanvas();
      this.restartWeights();
    } catch (err) {
      this.captionEl.textContent = `Could not decode that image (${err.message}).`;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.frameCount = 0;
    if (this.pauseBtn) this.pauseBtn.textContent = 'pause';
    this.rafId = requestAnimationFrame(() => this.loop());
  }

  pause() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.pauseBtn) this.pauseBtn.textContent = 'train';
  }

  loop() {
    if (!this.running || this.disposed) return;
    const t0 = performance.now();
    let steps = 0;
    let mse = this.lastLoss;
    while (steps < 12 && performance.now() - t0 < 10) {
      mse = this.mlp.trainBatch(this.feats, this.targets, 96, this.lr);
      steps += 1;
    }
    this.lastLoss = mse;
    this.emaLoss = this.emaLoss === 0 ? mse : 0.90 * this.emaLoss + 0.10 * mse;
    this.frameCount += 1;

    if (this.mlp.t % 10 < steps || this.mlp.t < 24) {
      this.lossHistory.push(this.emaLoss);
      if (this.lossHistory.length > 90) this.lossHistory.shift();
    }

    if (this.frameCount % 2 === 0 || this.mlp.t < 24) {
      this.renderFrame();
    }
    this.updateReadout();
    this.rafId = requestAnimationFrame(() => this.loop());
  }

  renderFrame() {
    this.mlp.renderIntoImageData(this.feats, this.imgData);
    this.offCtx.putImageData(this.imgData, 0, 0);
    this.ctx.drawImage(this.off, 0, 0, this.dispW, this.dispH);
  }

  updateReadout() {
    this.stepEl.textContent = this.mlp.t.toLocaleString();
    if (this.emaLoss > 0) {
      const psnr = -10 * Math.log10(Math.max(1e-7, this.emaLoss));
      this.psnrEl.textContent = `${psnr.toFixed(1)} dB`;
    } else {
      this.psnrEl.textContent = '—';
    }
    const h = this.lossHistory;
    if (h.length < 2) {
      this.sparkEl.innerHTML = '';
      return;
    }
    const maxL = Math.max(0.05, ...h);
    const pts = h.map((v, i) => {
      const x = (i / (h.length - 1)) * 44;
      const y = 11 - (Math.min(v, maxL) / maxL) * 9.5;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    this.sparkEl.innerHTML = `<path d="${pts}" fill="none" stroke="#7d392f" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />`;
  }
}
