'use strict';

(function () {
  const byId = (id) => document.getElementById(id);
  const WINDOW_SECONDS = 6;
  const DEFAULT_STATE = { fps: 20, K: 16, n: 6, latency: 180, rtc: false, threshold: 4, ensemble: false, m: 0 };
  const PRESETS = {
    sync: { fps: 20, K: 16, n: 6, latency: 180, rtc: false, threshold: 4, ensemble: false, m: 0 },
    syncOne: { fps: 20, K: 16, n: 1, latency: 180, rtc: false, threshold: 4, ensemble: false, m: 0 },
    syncGap: { fps: 20, K: 16, n: 2, latency: 180, rtc: false, threshold: 4, ensemble: false, m: 0 },
    rtc: { fps: 20, K: 16, n: 6, latency: 180, rtc: true, threshold: 4, ensemble: false, m: 0 },
    rtcGap: { fps: 20, K: 16, n: 6, latency: 180, rtc: true, threshold: 2, ensemble: false, m: 0 },
    ensemble: { fps: 20, K: 16, n: 1, latency: 180, rtc: false, threshold: 4, ensemble: true, m: 0 },
  };
  const COLORS = {
    ink: '#183044', soft: '#4f6475', grid: '#dbe6ec', gridSoft: '#edf3f6',
    old: '#9bb8ca', new: '#138a7f', busy: '#e7b84f', skip: '#e39462', gap: '#c95b5b',
    gapSoft: '#fae8e8', ensemble: '#7863b5', target: '#0e6f69', actual: '#c85b2c',
  };

  const els = {
    K: byId('K'), n: byId('n'), latency: byId('latency'), rtc: byId('rtc'), threshold: byId('threshold'),
    ensemble: byId('ensemble'), ensembleM: byId('ensemble-m'), fps: byId('fps'),
    KValue: byId('K-value'), nValue: byId('n-value'), latencyValue: byId('latency-value'),
    thresholdValue: byId('threshold-value'), mValue: byId('m-value'), tickPeriod: byId('tick-period'),
    latencyHint: byId('latency-hint'), thresholdHint: byId('threshold-hint'), mHint: byId('m-hint'),
    timeline: byId('timeline'), trace: byId('trace'), timelineWindow: byId('timeline-window'),
    traceMode: byId('trace-mode'), tickDetail: byId('tick-detail'), timelineDesc: byId('timeline-desc'),
    traceDesc: byId('trace-desc'), statTicks: byId('stat-ticks'), statDuration: byId('stat-duration'),
    statGaps: byId('stat-gaps'), statGapRatio: byId('stat-gap-ratio'), statLag: byId('stat-lag'),
    statLagMs: byId('stat-lag-ms'), statCoverage: byId('stat-coverage'), statInferences: byId('stat-inferences'),
  };
  const presetButtons = Array.from(document.querySelectorAll('[data-preset]'));
  const timelineCtx = els.timeline.getContext('2d');
  const traceCtx = els.trace.getContext('2d');

  let state = { ...DEFAULT_STATE };
  let result = null;
  let hoverTick = null;
  let scrollTick = 0;
  let visibleTicks = 46;
  let resizeFrame = 0;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const fmt = (v, digits) => Number(v).toFixed(digits);

  // 合成目标：0-100% 的夹爪开度，含一次快速闭合和一次快速张开。
  function targetAt(tick, fps) {
    const t = tick / fps;
    const keys = [
      [0, 0.08], [0.35, 0.08], [0.85, 0.34], [1.35, 0.34], [1.62, 0.96], [2.05, 0.96],
      [2.28, 0.08], [3.05, 0.08], [3.3, 0.9], [3.72, 0.9], [3.98, 0.18], [4.65, 0.18],
      [4.95, 0.68], [5.35, 0.68], [5.58, 0.22], [6, 0.22],
    ];
    if (t <= 0) return 100 * keys[0][1];
    if (t >= WINDOW_SECONDS) return 100 * keys[keys.length - 1][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b = keys[i + 1];
    }
    return 100 * keys[keys.length - 1][1];
  }

  // 动作块：准确预测生成 tick 之后的合成目标（不叠加模型误差），
  // 这样同步、RTC 与时间集成的差异只来自执行时序。
  function makeChunk(startTick, K, fps, inferenceId, reason) {
    const values = new Float64Array(K);
    for (let j = 0; j < K; j++) values[j] = targetAt(startTick + j, fps);
    return { startTick, K, fps, inferenceId, reason, values };
  }

  function simulate() {
    const fps = state.fps;
    const periodMs = 1000 / fps;
    const ticks = WINDOW_SECONDS * fps;
    const K = clamp(Math.round(state.K), 1, 100);
    const n = clamp(Math.round(state.n), 1, K);
    const d = Math.ceil(state.latency / periodMs);
    const threshold = state.ensemble ? 1 : clamp(Math.round(state.threshold), 0, K);
    const ensemble = state.ensemble;
    const rtc = state.rtc && !ensemble;

    const rows = [];
    const chunks = [];
    const inferences = [];
    let nextId = 1;
    let current = null;
    let cursor = 0;
    let limit = Math.min(K, n);
    let inFlight = [];
    let nextRequestTick = null;
    let previousAction = null;


    function request(startTick, reason) {
      const job = { id: nextId++, startTick, arriveTick: startTick + d, reason, chunk: null };
      inferences.push(job);
      inFlight.push(job);
      return job;
    }

    // 统一首块：从 tick 0 的观测开始执行；首块不计入推理次数。
    const first = {
      id: 1, startTick: 0, arriveTick: 0, reason: '首块（tick 0 生成）',
      chunk: makeChunk(0, K, fps, 1, '首块（tick 0 生成）'),
    };
    first.chunk.chunkIndex = 1;
    chunks.push(first.chunk);
    current = first.chunk;
    cursor = 0;
    limit = Math.min(K, n);
    nextRequestTick = ensemble ? 0 : rtc ? null : (d < n ? n - d : 0);
    // 若延迟大于 n，首块在执行完 n 步后立即重规划；延迟小于 n 时提前 d 个 tick 发起。
    if (rtc) {
      // 首块在第 0 个 tick 从当前观测生成；按剩余步数阈值立即启动下一轮。
    }

    for (let tick = 0; tick < ticks; tick++) {
      const target = targetAt(tick, fps);
      const row = {
        tick, timeMs: tick * periodMs, target, kind: 'gap', value: target, actionTick: tick,
        lagTicks: 0, requestId: null, arriveId: null, arrivedChunk: null, busyIds: [], skipped: 0,
        executedStep: null, chunkIndex: null, inferenceId: null, ensemble: null, gapReason: null, rtc,
      };

      // 1) 到期的推理结果成为新块。
      const arrived = inFlight.filter((job) => job.arriveTick === tick);
      inFlight = inFlight.filter((job) => job.arriveTick !== tick);
      arrived.sort((a, b) => a.id - b.id);
      let arrival = null;
      for (const job of arrived) {
        job.chunk = makeChunk(job.startTick, K, fps, job.id, job.reason);
        job.chunk.chunkIndex = chunks.length + 1;
        chunks.push(job.chunk);
        arrival = job;
        row.arriveId = job.id;
        row.arrivedChunk = job.chunk.chunkIndex;
        if (!ensemble) {
          // RTC 跳过已过期前缀后仍执行完整的 n 步；同步模式不跳步。
          const skip = rtc ? Math.min(K, Math.max(0, tick - job.startTick)) : 0;
          row.skipped = skip;
          current = job.chunk;
          cursor = skip;
          limit = Math.min(K, skip + n);
        }
      }
      if (!ensemble && !rtc && arrival) {
        nextRequestTick = tick + Math.max(0, Math.min(n, K) - d);
      }

      // 2) 按策略安排下一轮推理。
      if (ensemble) {
        if (tick === 0 || (current && tick >= current.startTick + threshold)) {
          const job = request(tick, '每步重规划');
          row.requestId = job.id;
        }
      } else if (rtc) {
        const remaining = current ? Math.max(0, limit - cursor) : 0;
        const busy = inFlight.length > 0;
        if (!busy && remaining <= threshold) {
          const job = request(tick, remaining === 0 ? '旧块耗尽' : '达到提前阈值');
          row.requestId = job.id;
        }
      } else if (nextRequestTick !== null && tick >= nextRequestTick && inFlight.length === 0) {
        const job = request(tick, tick === 0 ? '首轮后重规划' : '执行 n 步后重规划');
        row.requestId = job.id;
        nextRequestTick = null;
      }

      // 3) 当前 tick 执行什么动作。
      if (ensemble) {
        const candidates = chunks
          .filter((c) => c.startTick <= tick && tick < c.startTick + c.K)
          .sort((a, b) => a.inferenceId - b.inferenceId);
        if (candidates.length) {
          const raw = candidates.map((_, i) => Math.exp(-state.m * i));
          const sum = raw.reduce((a, b) => a + b, 0);
          const weights = raw.map((w) => w / sum);
          let value = 0;
          let lag = 0;
          candidates.forEach((c, i) => {
            value += weights[i] * c.values[tick - c.startTick];
            lag += weights[i] * (tick - c.startTick);
          });
          row.kind = 'ensemble';
          row.value = value;
          row.lagTicks = lag;
          row.actionTick = tick - lag;
          row.ensemble = {
            contributors: candidates.map((c, i) => ({
              id: c.inferenceId, chunkIndex: c.chunkIndex, startTick: c.startTick,
              age: tick - c.startTick, weight: weights[i], value: c.values[tick - c.startTick],
            })),
          };
          previousAction = { tick: row.actionTick, value };
        } else {
          row.kind = 'gap';
          row.gapReason = '等待预测块';
          row.value = previousAction ? previousAction.value : target;
          row.actionTick = previousAction ? previousAction.tick : tick;
          row.lagTicks = tick - row.actionTick;
        }
      } else if (current && cursor < current.K && cursor < limit) {
        const step = cursor;
        const actionTick = current.startTick + step;
        const value = current.values[step];
        const justArrived = arrival && arrival.chunk === current;
        row.kind = justArrived && step === row.skipped ? 'new' : 'old';
        if (tick === 0 && step === 0) row.kind = 'new';
        row.value = value;
        row.actionTick = actionTick;
        row.lagTicks = Math.max(0, tick - actionTick);
        row.executedStep = step;
        row.chunkIndex = current.chunkIndex;
        row.inferenceId = current.inferenceId;
        cursor++;
        previousAction = { tick: actionTick, value };
        // 同步模式：本块执行 n 步（或到 K）后，在下一个 tick 发起下一轮推理。
        if (!rtc && cursor >= limit && nextRequestTick === null) nextRequestTick = tick + 1;
      } else {
        row.kind = 'gap';
        row.gapReason = rtc ? '旧块耗尽（阈值不足）' : '旧块耗尽（延迟 > n）';
        row.value = previousAction ? previousAction.value : target;
        row.actionTick = previousAction ? previousAction.tick : tick;
        row.lagTicks = tick - row.actionTick;
        if (!rtc && !inFlight.length && nextRequestTick === null) nextRequestTick = tick;
      }

      // 4) 记录本 tick 正在后台计算的推理（busy）。
      row.busyIds = inFlight
        .filter((job) => job.startTick <= tick && job.arriveTick > tick)
        .map((job) => job.id);
      rows.push(row);
    }

    let gaps = 0;
    let lagSum = 0;
    let lagMax = 0;
    for (const row of rows) {
      if (row.kind === 'gap') gaps++;
      lagSum += row.lagTicks;
      lagMax = Math.max(lagMax, row.lagTicks);
    }
    const count = inferences.length;
    return {
      fps, periodMs, ticks, K, n, d, threshold, rtc, ensemble, rows, chunks, inferences,
      stats: {
        ticks, gaps, gapRatio: gaps / ticks, lagAvg: lagSum / ticks, lagMax,
        coverage: count ? ticks / count : 0, inferences: count,
      },
    };
  }

  function syncInputs() {
    els.fps.value = String(state.fps);
    els.K.value = String(state.K);
    els.K.min = '1';
    els.K.max = '100';
    els.n.max = String(state.K);
    els.n.value = String(Math.min(state.n, state.K));
    els.latency.value = String(state.latency);
    els.rtc.checked = state.rtc;
    els.threshold.max = String(state.K);
    els.threshold.value = String(Math.min(state.threshold, state.K));
    els.ensemble.checked = state.ensemble;
    els.ensembleM.value = String(state.m);
  }

  function readInputs() {
    const K = clamp(Math.round(Number(els.K.value) || 1), 1, 100);
    state.fps = Number(els.fps.value) || 20;
    state.K = K;
    state.n = clamp(Math.round(Number(els.n.value) || 1), 1, K);
    state.latency = clamp(Number(els.latency.value) || 0, 0, 500);
    state.rtc = els.rtc.checked;
    state.threshold = clamp(Math.round(Number(els.threshold.value) || 0), 0, K);
    state.ensemble = els.ensemble.checked;
    state.m = clamp(Number(els.ensembleM.value) || 0, -1, 1);
    syncInputs();
  }


  function updateLabels() {
    const periodMs = 1000 / state.fps;
    const d = Math.ceil(state.latency / periodMs);
    els.KValue.textContent = String(state.K);
    els.nValue.textContent = String(state.n);
    els.latencyValue.textContent = state.latency + ' ms';
    els.thresholdValue.textContent = state.threshold + ' 步';
    els.mValue.textContent = 'm = ' + fmt(state.m, 2);
    els.tickPeriod.textContent = fmt(periodMs, 0) + ' ms / tick';
    els.latencyHint.textContent =
      '固定延迟；当前每 tick ' + fmt(periodMs, 0) + ' ms，向上取整占 ' + d + ' 个 tick。';
    els.thresholdHint.textContent =
      '仅 RTC 生效：剩余步数 ≤ 阈值时启动下一轮推理。阈值 ≥ 延迟 ' + d +
      ' tick 时可无缝衔接；更小会因旧块耗尽出现空档。';
    els.mHint.textContent =
      '权重 ∝ exp(−m·i)，i=0 为最旧预测；当前 ' +
      (state.m === 0 ? '等权平均。' : state.m > 0 ? '偏向较早预测。' : '偏向最新预测。');
    const active = Object.entries(PRESETS).find(([, p]) =>
      Object.keys(DEFAULT_STATE).every((key) => p[key] === state[key]));
    presetButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(Boolean(active && active[0] === button.dataset.preset)));
    });
  }

  function renderStats(sim) {
    const s = sim.stats;
    els.statTicks.textContent = String(s.ticks);
    els.statDuration.textContent = fmt(s.ticks / sim.fps, 1) + ' s · ' + sim.fps + ' Hz';
    els.statGaps.textContent = String(s.gaps);
    els.statGapRatio.textContent = '占 ' + fmt(100 * s.gapRatio, 1) + '%';
    els.statLag.textContent = fmt(s.lagAvg, 1) + ' / ' + fmt(s.lagMax, 1);
    els.statLagMs.textContent = fmt(s.lagAvg * sim.periodMs, 0) + ' / ' + fmt(s.lagMax * sim.periodMs, 0) + ' ms';
    els.statCoverage.textContent = fmt(s.coverage, 1);
    els.statInferences.textContent = String(s.inferences);
    els.traceMode.textContent = sim.ensemble ? '时间集成' : sim.rtc ? 'RTC 模式' : '同步模式';
  }

  function setupCanvas(canvas, ctx) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, Math.round(rect.width));
    const height = Math.max(150, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function timelineMetrics(width) {
    const left = width < 560 ? 58 : 80;
    const right = 14;
    const top = width < 560 ? 46 : 52;
    const bottom = 24;
    const plotW = Math.max(120, width - left - right);
    const plotH = Math.max(110, els.timeline.clientHeight - top - bottom);
    return { left, right, top, bottom, plotW, plotH };
  }

  function drawTimeline(sim) {
    const ctx = timelineCtx;
    const { width, height } = setupCanvas(els.timeline, ctx);
    const m = timelineMetrics(width);
    const tickH = m.plotH / 4;
    const maxVisible = Math.max(10, Math.floor(m.plotW / 15));
    visibleTicks = Math.min(sim.ticks, maxVisible);
    const maxScroll = Math.max(0, sim.ticks - visibleTicks);
    scrollTick = clamp(scrollTick, 0, maxScroll);
    const tickW = m.plotW / visibleTicks;
    const first = scrollTick;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    els.timelineWindow.textContent =
      visibleTicks >= sim.ticks ? '显示全部 ' + sim.ticks + ' 个 tick'
        : 'tick ' + first + '–' + (first + visibleTicks - 1) + ' / ' + (sim.ticks - 1) + '（滚轮或拖动底部滑块）';

    // 上方毫秒刻度：每个 tick 一条刻度线，按密度标注数值。
    const labelEvery = tickW < 24 ? 5 : tickW < 36 ? 3 : tickW < 54 ? 2 : 1;
    ctx.textBaseline = 'alphabetic';
    ctx.font = '10.5px ui-monospace, Consolas, monospace';
    ctx.fillStyle = COLORS.soft;
    ctx.textAlign = 'left';
    ctx.fillText('时间 ms', 8, 14);
    for (let k = 0; k < visibleTicks; k++) {
      const row = sim.rows[first + k];
      const x = m.left + (k + 0.5) * tickW;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, m.top - 7);
      ctx.lineTo(x, m.top - 1);
      ctx.stroke();
      if (k % labelEvery === 0 || k === visibleTicks - 1) {
        ctx.fillStyle = COLORS.soft;
        ctx.textAlign = 'center';
        ctx.fillText(fmt(row.timeMs, 0), x, m.top - 11);
      }
    }

    // 轨道标签与底色。
    const lanes = ['动作来源', '推理 busy', '到达 / 跳过', '时间集成'];
    ctx.font = '11.5px system-ui, sans-serif';
    for (let lane = 0; lane < 4; lane++) {
      const y = m.top + lane * tickH;
      ctx.fillStyle = lane % 2 ? '#f8fbfc' : '#ffffff';
      ctx.fillRect(m.left, y, m.plotW, tickH);
      ctx.strokeStyle = COLORS.gridSoft;
      ctx.beginPath();
      ctx.moveTo(m.left, y + tickH);
      ctx.lineTo(m.left + m.plotW, y + tickH);
      ctx.stroke();
      ctx.fillStyle = COLORS.soft;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(lanes[lane], 6, y + tickH / 2);
    }
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(m.left, m.top, m.plotW, m.plotH);

    for (let k = 0; k < visibleTicks; k++) {
      const idx = first + k;
      const row = sim.rows[idx];
      const x = m.left + k * tickW;
      const cx = x + tickW / 2;
      const y0 = m.top;
      const y1 = m.top + tickH;
      const y2 = m.top + tickH * 2;
      const y3 = m.top + tickH * 3;
      const gap = 1.25;

      if (hoverTick === idx) {
        ctx.fillStyle = 'rgba(14, 111, 105, 0.10)';
        ctx.fillRect(x, m.top, tickW, m.plotH);
        ctx.strokeStyle = COLORS.new;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.75, m.top + 0.75, Math.max(1, tickW - 1.5), m.plotH - 1.5);
      }

      // 轨道 1：旧块 / 新块 / 空档 / 集成。
      const actionColor = row.kind === 'gap' ? COLORS.gap
        : row.kind === 'ensemble' ? COLORS.ensemble
          : row.kind === 'new' ? COLORS.new : COLORS.old;
      ctx.fillStyle = actionColor;
      roundRect(ctx, x + gap, y0 + 5, Math.max(1.5, tickW - gap * 2), tickH - 10, 3);
      ctx.fill();

      // 轨道 2：推理 busy（从请求 tick 到到达前）。
      if (row.busyIds.length) {
        ctx.fillStyle = COLORS.busy;
        roundRect(ctx, x + gap, y1 + 8, Math.max(1.5, tickW - gap * 2), tickH - 16, 3);
        ctx.fill();
        if (tickW >= 25) {
          ctx.fillStyle = '#3d2f05';
          ctx.font = '700 10px ui-monospace, Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('I' + row.busyIds.join('/'), cx, y1 + tickH / 2);
        }
      } else if (row.requestId) {
        ctx.strokeStyle = '#9b7416';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, y1 + tickH / 2, Math.min(4.5, tickW * 0.22), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 轨道 3：到达标记、跳过过期前缀、以及空档标记。
      if (row.arriveId) {
        ctx.fillStyle = row.skipped > 0 ? COLORS.skip : COLORS.new;
        roundRect(ctx, x + gap, y2 + 8, Math.max(1.5, tickW - gap * 2), tickH - 16, 3);
        ctx.fill();
        if (tickW >= 34) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 10px ui-monospace, Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(row.skipped > 0 ? '−' + row.skipped : '0', cx, y2 + tickH / 2);
        }
      } else if (row.kind === 'gap') {
        ctx.strokeStyle = COLORS.gap;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(x + 2, y2 + tickH / 2);
        ctx.lineTo(x + tickW - 2, y2 + tickH / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 轨道 4：时间集成——堆叠条显示每块归一化权重（由下到上按最旧到最新）。
      if (row.kind === 'ensemble' && row.ensemble) {
        const list = row.ensemble.contributors;
        const barH = tickH - 16;
        const baseY = y3 + tickH - 8;
        let used = 0;
        list.forEach((c, ci) => {
          const h = Math.max(1, c.weight * barH);
          const shade = ci === list.length - 1 ? COLORS.ensemble : ci === 0 ? '#a696d0' : '#8d7ac2';
          ctx.fillStyle = shade;
          ctx.fillRect(x + Math.max(2, tickW * 0.18), baseY - used - h, Math.max(2, tickW * 0.64), Math.max(1, h - 0.6));
          used += h;
        });
        if (tickW >= 30) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 9.5px ui-monospace, Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(list.length + '块', cx, baseY - barH * 0.38);
        }
      }
    }

    // 底部 tick 编号。
    ctx.font = '10.5px ui-monospace, Consolas, monospace';
    ctx.fillStyle = COLORS.soft;
    ctx.textBaseline = 'alphabetic';
    const tickEvery = tickW < 20 ? 4 : tickW < 30 ? 2 : 1;
    for (let k = 0; k < visibleTicks; k += tickEvery) {
      ctx.textAlign = 'center';
      ctx.fillText('t' + (first + k), m.left + (k + 0.5) * tickW, height - 7);
    }

    // 底部迷你滚动滑块（仅当可见窗口小于总 tick 时显示）。
    if (sim.ticks > visibleTicks) {
      const sx = m.left;
      const sw = m.plotW;
      const sy = height - 5;
      ctx.fillStyle = '#dce8ed';
      ctx.fillRect(sx, sy, sw, 2.5);
      const thumbW = Math.max(22, (visibleTicks / sim.ticks) * sw);
      const thumbX = sx + (scrollTick / maxScroll) * (sw - thumbW);
      ctx.fillStyle = COLORS.new;
      ctx.fillRect(thumbX, sy - 0.5, thumbW, 3.5);
    }

    els.timelineDesc.textContent =
      '当前显示 tick ' + first + ' 至 ' + (first + visibleTicks - 1) + '，每格 ' + fmt(sim.periodMs, 0) +
      ' ms。轨道依次为动作来源（蓝灰旧块、青绿新块、红色空档、紫色集成）、推理 busy（黄色，I 编号）、到达与跳过过期步数（橙色 −d）、时间集成各块归一化权重。';
  }

  function drawTrace(sim) {
    const ctx = traceCtx;
    const { width, height } = setupCanvas(els.trace, ctx);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    const left = width < 560 ? 40 : 52;
    const right = 16;
    const top = 22;
    const bottom = 36;
    const plotW = Math.max(150, width - left - right);
    const plotH = Math.max(100, height - top - bottom);
    const xAt = (tick) => left + (tick / (sim.ticks - 1)) * plotW;
    const yAt = (value) => top + (1 - value / 100) * plotH;
    const stepHalf = plotW / (sim.ticks - 1) / 2;

    ctx.fillStyle = '#fbfdfe';
    ctx.fillRect(left, top, plotW, plotH);
    for (let v = 0; v <= 100; v += 25) {
      const y = yAt(v);
      ctx.strokeStyle = v === 0 ? COLORS.grid : COLORS.gridSoft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(left + plotW, y);
      ctx.stroke();
      ctx.fillStyle = COLORS.soft;
      ctx.font = '11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(v + '%', left - 7, y);
    }
    const secStep = width < 520 ? 2 : 1;
    for (let sec = 0; sec <= WINDOW_SECONDS; sec += secStep) {
      const x = xAt(Math.min(sim.ticks - 1, sec * sim.fps));
      ctx.strokeStyle = COLORS.gridSoft;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + plotH);
      ctx.stroke();
      ctx.fillStyle = COLORS.soft;
      ctx.font = '11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(sec + 's', x, top + plotH + 8);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COLORS.soft;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('夹爪开度', left, 14);
    ctx.textAlign = 'right';
    ctx.fillText('时间', width - right, height - 3);

    // 空档背景带。
    for (let i = 0; i < sim.ticks; i++) {
      if (sim.rows[i].kind !== 'gap') continue;
      let j = i;
      while (j + 1 < sim.ticks && sim.rows[j + 1].kind === 'gap') j++;
      const x0 = Math.max(left, xAt(i) - stepHalf);
      const x1 = Math.min(left + plotW, xAt(j) + stepHalf);
      ctx.fillStyle = COLORS.gapSoft;
      ctx.fillRect(x0, top, Math.max(1, x1 - x0), plotH);
      i = j;
    }

    // 理想动作：逐 tick 采样目标轨迹。
    ctx.beginPath();
    for (let i = 0; i < sim.ticks; i++) {
      const x = xAt(i);
      const y = yAt(sim.rows[i].target);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = COLORS.target;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 实际动作：每个 tick 水平保持、tick 边界垂直跳变。
    ctx.beginPath();
    for (let i = 0; i < sim.ticks; i++) {
      const x0 = Math.max(left, xAt(i) - stepHalf);
      const x1 = Math.min(left + plotW, xAt(i) + stepHalf);
      const y = yAt(sim.rows[i].value);
      if (i === 0) ctx.moveTo(x0, y);
      else ctx.lineTo(x0, y);
      ctx.lineTo(x1, y);
      if (i < sim.ticks - 1) ctx.lineTo(x1, yAt(sim.rows[i + 1].value));
    }
    ctx.strokeStyle = COLORS.actual;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 鼠标悬停时画游标和两个读数点。
    if (hoverTick !== null && hoverTick < sim.ticks) {
      const row = sim.rows[hoverTick];
      const x = xAt(hoverTick);
      ctx.strokeStyle = 'rgba(24, 48, 68, 0.5)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.target;
      ctx.beginPath();
      ctx.arc(x, yAt(row.target), 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.actual;
      ctx.beginPath();
      ctx.arc(x, yAt(row.value), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 标注快速开合的时间区段。
    ctx.fillStyle = COLORS.soft;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('快速开合区间 →', left + 8, top + 15);

    els.traceDesc.textContent =
      '横轴为 ' + WINDOW_SECONDS + ' 秒（' + sim.ticks + ' 个 tick），纵轴为夹爪开度 0–100%。绿色平滑线为理想目标轨迹，橙色台阶线为实际执行动作，浅红背景为旧块耗尽后的空档保持。平均滞后 ' +
      fmt(sim.stats.lagAvg, 1) + ' tick，最大滞后 ' + fmt(sim.stats.lagMax, 1) + ' tick。';
  }

  function describeTick(index) {
    if (!result || index === null || index < 0 || index >= result.ticks) return;
    const row = result.rows[index];
    const parts = ['t' + index + '（' + fmt(row.timeMs, 0) + ' ms）'];
    if (row.kind === 'gap') {
      parts.push('空档：' + (row.gapReason || '无可用动作'));
      parts.push('保持 ' + fmt(row.value, 1) + '%');
    } else if (row.kind === 'ensemble' && row.ensemble) {
      parts.push('时间集成 ' + row.ensemble.contributors.length + ' 块 → ' + fmt(row.value, 1) + '%');
      const top = [...row.ensemble.contributors].sort((a, b) => b.weight - a.weight).slice(0, 3);
      parts.push(top.map((c) => '块#' + c.chunkIndex + ' ' + fmt(c.weight * 100, 0) + '%').join('，'));
      parts.push('平均观测年龄 ' + fmt(row.lagTicks, 1) + ' tick');
    } else {
      parts.push(row.kind === 'new' ? '新块到达并执行' : '旧块执行');
      parts.push('块#' + row.chunkIndex + ' 第 ' + row.executedStep + ' 步 → ' + fmt(row.value, 1) + '%');
      parts.push('滞后 ' + fmt(row.lagTicks, 1) + ' tick');
    }
    if (row.requestId) parts.push('启动推理 I' + row.requestId);
    if (row.arriveId) {
      parts.push('I' + row.arriveId + ' 到达' + (row.skipped > 0 ? '，跳过 ' + row.skipped + ' 个过期步' : '，无过期步'));
    }
    if (row.busyIds.length) parts.push('推理中 ' + row.busyIds.map((id) => 'I' + id).join('/'));
    els.tickDetail.textContent = parts.join(' · ');
  }

  function updateTickDetail(index) {
    hoverTick = index;
    if (result) {
      drawTimeline(result);
      drawTrace(result);
      if (index !== null) describeTick(index);
    }
  }

  function resetDetail() {
    els.tickDetail.textContent = '将鼠标移到时间轴上，或聚焦后按 ← / → 方向键，查看单个 tick 的详情。';
  }

  function render() {
    updateLabels();
    result = simulate();
    renderStats(result);
    drawTimeline(result);
    drawTrace(result);
    if (hoverTick !== null) {
      hoverTick = clamp(hoverTick, 0, result.ticks - 1);
      describeTick(hoverTick);
    }
  }

  function applyPreset(name) {
    const preset = PRESETS[name];
    if (!preset) return;
    state = { ...preset };
    hoverTick = null;
    scrollTick = 0;
    syncInputs();
    resetDetail();
    render();
  }

  function handleInput() {
    readInputs();
    hoverTick = null;
    scrollTick = 0;
    resetDetail();
    render();
  }

  [els.K, els.n, els.latency, els.threshold, els.ensembleM].forEach((input) => {
    input.addEventListener('input', handleInput);
    input.addEventListener('change', handleInput);
  });
  [els.fps, els.rtc, els.ensemble].forEach((input) => input.addEventListener('change', handleInput));
  presetButtons.forEach((button) => button.addEventListener('click', () => applyPreset(button.dataset.preset)));
  byId('reset').addEventListener('click', () => applyPreset('sync'));

  // 时间轴交互：滚轮横向滚动、拖动底部滑块、鼠标悬停、键盘逐 tick。
  function tickFromPointer(event) {
    if (!result) return null;
    const rect = els.timeline.getBoundingClientRect();
    const m = timelineMetrics(rect.width);
    const x = event.clientX - rect.left;
    if (x < m.left || x > m.left + m.plotW) return null;
    const local = Math.floor(((x - m.left) / m.plotW) * visibleTicks);
    return clamp(scrollTick + local, 0, result.ticks - 1);
  }

  function scrollToTick(tick) {
    if (!result) return;
    const maxScroll = Math.max(0, result.ticks - visibleTicks);
    if (tick < scrollTick) scrollTick = tick;
    else if (tick >= scrollTick + visibleTicks) scrollTick = tick - visibleTicks + 1;
    scrollTick = clamp(scrollTick, 0, maxScroll);
  }

  let dragging = false;
  function scrubFromPointer(event) {
    if (!result) return;
    const rect = els.timeline.getBoundingClientRect();
    const m = timelineMetrics(rect.width);
    const thumbW = Math.max(22, (visibleTicks / result.ticks) * m.plotW);
    const ratio = clamp((event.clientX - rect.left - m.left - thumbW / 2) / Math.max(1, m.plotW - thumbW), 0, 1);
    scrollTick = Math.round(ratio * Math.max(0, result.ticks - visibleTicks));
    drawTimeline(result);
  }

  els.timeline.addEventListener('pointermove', (event) => {
    if (!result || dragging) return;
    if (event.pointerType === 'mouse' && event.buttons) return;
    const tick = tickFromPointer(event);
    if (tick !== null && tick !== hoverTick) updateTickDetail(tick);
  });
  els.timeline.addEventListener('pointerleave', () => {
    if (document.activeElement === els.timeline || dragging) return;
    updateTickDetail(null);
    resetDetail();
  });
  els.timeline.addEventListener('wheel', (event) => {
    if (!result) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    const maxScroll = Math.max(0, result.ticks - visibleTicks);
    if (maxScroll === 0) return;
    event.preventDefault();
    scrollTick = clamp(scrollTick + Math.sign(delta), 0, maxScroll);
    drawTimeline(result);
  }, { passive: false });
  els.timeline.addEventListener('pointerdown', (event) => {
    if (!result) return;
    const rect = els.timeline.getBoundingClientRect();
    if (event.clientY - rect.top >= rect.height - 18 && result.ticks > visibleTicks) {
      dragging = true;
      els.timeline.setPointerCapture?.(event.pointerId);
      scrubFromPointer(event);
      event.preventDefault();
    }
  });
  els.timeline.addEventListener('pointermove', (event) => {
    if (dragging) scrubFromPointer(event);
  });
  els.timeline.addEventListener('pointerup', (event) => {
    if (!dragging) return;
    dragging = false;
    els.timeline.releasePointerCapture?.(event.pointerId);
  });
  els.timeline.addEventListener('pointercancel', () => { dragging = false; });

  els.timeline.addEventListener('focus', () => {
    if (hoverTick === null) updateTickDetail(scrollTick);
    else describeTick(hoverTick);
  });
  els.timeline.addEventListener('keydown', (event) => {
    if (!result) return;
    const current = hoverTick === null ? scrollTick : hoverTick;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = clamp(current + (event.key === 'ArrowRight' ? 1 : -1), 0, result.ticks - 1);
      scrollToTick(next);
      updateTickDetail(next);
    } else if (event.key === 'Home') {
      event.preventDefault();
      scrollToTick(0);
      updateTickDetail(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      scrollToTick(result.ticks - 1);
      updateTickDetail(result.ticks - 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      updateTickDetail(null);
      resetDetail();
    }
  });
  els.timeline.addEventListener('blur', () => {
    updateTickDetail(null);
    resetDetail();
  });

  function scheduleResize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => { if (result) { drawTimeline(result); drawTrace(result); } });
  }
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(scheduleResize);
    observer.observe(els.timeline);
    observer.observe(els.trace);
  } else {
    window.addEventListener('resize', scheduleResize);
  }

  syncInputs();
  render();
})();