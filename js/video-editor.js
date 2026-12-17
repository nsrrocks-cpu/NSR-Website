(() => {
  const $ = (s) => document.querySelector(s);
  const fileInput = $('#ve-file');
  const canvas = $('#ve-canvas');
  const wrap = $('#ve-canvas-wrap');
  const empty = $('#ve-empty');
  const status = $('#ve-status');
  const meta = $('#ve-meta');
  const playBtn = $('#ve-play');
  const pauseBtn = $('#ve-pause');
  const seek = $('#ve-seek');
  const startR = $('#ve-start');
  const endR = $('#ve-end');
  const startOut = $('#ve-start-out');
  const endOut = $('#ve-end-out');
  const timeOut = $('#ve-time');
  const speed = $('#ve-speed');
  const textInput = $('#ve-text');
  const textSize = $('#ve-text-size');
  const textPos = $('#ve-text-pos');
  const exportBtn = $('#ve-export');
  const resetBtn = $('#ve-reset');
  const exportStatus = $('#ve-export-status');
  const ratioChips = Array.from(document.querySelectorAll('#ve-ratio-chips .chip'));

  const video = document.createElement('video');
  video.playsInline = true;
  video.preload = 'metadata';
  video.muted = false;

  let ratio = '16:9';
  let raf = 0;
  let recording = false;
  let recorder = null;
  let chunks = [];
  let currentUrl = '';

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ':' + String(sec).padStart(2, '0');
  }
  function setStatus(msg) { status.textContent = msg; }
  function setExport(msg) { exportStatus.textContent = msg; }

  function ratioDims(r) {
    switch (r) {
      case '9:16': return { w: 1080, h: 1920 };
      case '1:1': return { w: 1080, h: 1080 };
      case '4:5': return { w: 1080, h: 1350 };
      default: return { w: 1280, h: 720 };
    }
  }

  function applyRatio() {
    const d = ratioDims(ratio);
    canvas.width = d.w;
    canvas.height = d.h;
    drawFrame();
  }

  function getTrim() {
    const start = parseFloat(startR.value || '0') || 0;
    const end = parseFloat(endR.value || '0') || 0;
    return { start, end: end > start ? end : start };
  }

  function drawFrame() {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#0b0b10';
    ctx.fillRect(0, 0, W, H);

    const vw = video.videoWidth || 0;
    const vh = video.videoHeight || 0;
    if (vw && vh) {
      const srcR = vw / vh;
      const dstR = W / H;
      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (srcR > dstR) { // video wider -> crop sides
        sh = vh;
        sw = sh * dstR;
        sx = (vw - sw) / 2;
      } else { // video taller -> crop top/bottom
        sw = vw;
        sh = sw / dstR;
        sy = (vh - sh) / 2;
      }
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#15151d';
      ctx.fillRect(0, 0, W, H);
    }

    const txt = (textInput.value || '').trim();
    if (txt) {
      const size = parseInt(textSize.value, 10) || 64;
      ctx.font = `700 ${size}px "Bricolage Grotesque", DM Sans, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const x = W / 2;
      let y = H - Math.max(90, size);
      if (textPos.value === 'center') y = H / 2;
      if (textPos.value === 'top') y = Math.max(90, size);
      const padX = size * 0.7;
      const padY = size * 0.45;
      const metrics = ctx.measureText(txt);
      const boxW = Math.min(W - 40, metrics.width + padX * 2);
      const boxH = size + padY * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      const rx = x - boxW / 2;
      const ry = y - boxH / 2;
      const r = 14;
      ctx.beginPath();
      ctx.moveTo(rx + r, ry);
      ctx.arcTo(rx + boxW, ry, rx + boxW, ry + boxH, r);
      ctx.arcTo(rx + boxW, ry + boxH, rx, ry + boxH, r);
      ctx.arcTo(rx, ry + boxH, rx, ry, r);
      ctx.arcTo(rx, ry, rx + boxW, ry, r);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F6F3EA';
      ctx.fillText(txt, x, y + 2, W - 80);
    }
  }

  function syncTimeUI() {
    const dur = video.duration || 0;
    const cur = video.currentTime || 0;
    timeOut.textContent = fmt(cur) + ' / ' + fmt(dur);
    if (dur > 0) seek.value = String(Math.round((cur / dur) * 1000));
    startOut.textContent = (parseFloat(startR.value) || 0).toFixed(1) + 's';
    endOut.textContent = (parseFloat(endR.value) || 0).toFixed(1) + 's';
  }

  function tick() {
    const { start, end } = getTrim();
    if (!recording && video.duration && end > start && video.currentTime >= end) {
      video.pause();
      video.currentTime = start;
    }
    if (!video.paused || recording) {
      drawFrame();
      syncTimeUI();
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
    }
  }
  function ensureLoop() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function loadFile(file) {
    if (!file) return;
    if (currentUrl) { try { URL.revokeObjectURL(currentUrl); } catch (_) {} }
    const url = URL.createObjectURL(file);
    currentUrl = url;
    video.src = url;
    video.load();
    setStatus('Loading video…');
    meta.textContent = file.name + ' · ' + Math.max(1, Math.round(file.size / 1024 / 1024)) + 'MB';
    empty.style.display = 'none';
    video.addEventListener('loadedmetadata', () => {
      const dur = video.duration || 0;
      startR.max = String(dur.toFixed(1));
      endR.max = String(dur.toFixed(1));
      startR.value = '0';
      endR.value = String(dur.toFixed(1));
      seek.value = '0';
      video.playbackRate = parseFloat(speed.value) || 1;
      setStatus('Ready to edit');
      syncTimeUI();
      drawFrame();
    }, { once: true });
    video.addEventListener('error', () => {
      setStatus('Could not load this video');
      setExport('This browser could not decode the file. Try MP4 (H.264) or WebM.');
    }, { once: true });
  }

  fileInput.addEventListener('change', (e) => loadFile(e.target.files && e.target.files[0]));

  ['dragenter', 'dragover'].forEach((ev) => wrap.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.add('is-drag'); }));
  ['dragleave', 'drop'].forEach((ev) => wrap.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.remove('is-drag'); }));
  wrap.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && file.type.startsWith('video/')) loadFile(file);
  });

  playBtn.addEventListener('click', async () => {
    if (!video.src) return;
    try {
      const { start, end } = getTrim();
      if (video.currentTime < start || video.currentTime >= end) video.currentTime = start;
      await video.play();
      ensureLoop();
      setStatus(recording ? 'Recording export…' : 'Playing preview');
    } catch (e) { setExport('Playback blocked by browser. Click play again.'); }
  });
  pauseBtn.addEventListener('click', () => { video.pause(); if (!recording) setStatus('Paused'); });

  seek.addEventListener('input', () => {
    const dur = video.duration || 0;
    if (!dur) return;
    video.currentTime = (parseFloat(seek.value) / 1000) * dur;
    drawFrame(); syncTimeUI();
  });
  startR.addEventListener('input', () => {
    if (parseFloat(startR.value) > parseFloat(endR.value)) startR.value = endR.value;
    syncTimeUI();
  });
  endR.addEventListener('input', () => {
    if (parseFloat(endR.value) < parseFloat(startR.value)) endR.value = startR.value;
    syncTimeUI();
  });
  speed.addEventListener('change', () => { video.playbackRate = parseFloat(speed.value) || 1; });
  [textInput, textSize, textPos].forEach((el) => el.addEventListener('input', drawFrame));
  textPos.addEventListener('change', drawFrame);
  textSize.addEventListener('change', drawFrame);

  ratioChips.forEach((chip) => chip.addEventListener('click', () => {
    ratioChips.forEach((c) => c.classList.remove('chip--active'));
    chip.classList.add('chip--active');
    ratio = chip.dataset.ratio || '16:9';
    applyRatio();
  }));

  resetBtn.addEventListener('click', () => {
    textInput.value = '';
    speed.value = '1';
    video.playbackRate = 1;
    ratio = '16:9';
    ratioChips.forEach((c) => c.classList.toggle('chip--active', c.dataset.ratio === '16:9'));
    if (video.duration) { startR.value = '0'; endR.value = String(video.duration.toFixed(1)); video.currentTime = 0; }
    setExport('');
    applyRatio();
    syncTimeUI();
  });

  function pickMime() {
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    return candidates.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }

  exportBtn.addEventListener('click', async () => {
    if (!video.src || !video.duration) { setExport('Load a video first.'); return; }
    if (recording) { setExport('Export already in progress…'); return; }
    const mime = pickMime();
    if (!mime) { setExport('Export is not supported in this browser. Use Chrome/Edge.'); return; }
    const { start, end } = getTrim();
    if (end - start < 0.2) { setExport('Trim range is too short.'); return; }

    chunks = [];
    const stream = canvas.captureStream(30);
    // include audio when available
    try {
      const audioStream = video.captureStream ? video.captureStream() : null;
      if (audioStream) {
        audioStream.getAudioTracks().forEach((t) => stream.addTrack(t));
      }
    } catch (_) { /* no audio track available */ }

    try {
      recorder = new MediaRecorder(stream, { mimeType: mime });
    } catch (e) {
      setExport('Could not start recorder: ' + (e && e.message ? e.message : 'unknown error'));
      return;
    }
    recording = true;
    exportBtn.disabled = true;
    setStatus('Recording export…');
    setExport('Exporting ' + (end - start).toFixed(1) + 's… keep this tab open.');

    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      recording = false;
      exportBtn.disabled = false;
      video.pause();
      const blob = new Blob(chunks, { type: mime });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nr-video-edit.webm';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setStatus('Export complete');
      setExport('Downloaded nr-video-edit.webm (' + Math.max(1, Math.round(blob.size / 1024 / 1024)) + ' MB).');
    };

    video.pause();
    video.currentTime = start;
    await new Promise((resolve) => {
      const done = () => { video.removeEventListener('seeked', done); resolve(); };
      video.addEventListener('seeked', done);
    });
    recorder.start(100);
    ensureLoop();
    try { await video.play(); } catch (_) { /* user gesture already happened */ }

    const finishExport = () => {
      video.removeEventListener('timeupdate', stopAtEnd);
      video.removeEventListener('ended', finishExport);
      video.pause();
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    };
    const stopAtEnd = () => {
      const { end: e2 } = getTrim();
      if (video.currentTime >= e2 || video.ended) finishExport();
    };
    video.addEventListener('timeupdate', stopAtEnd);
    video.addEventListener('ended', finishExport);
  });

  // Initial canvas & time render (loop starts on playback/export)
  applyRatio();
  syncTimeUI();
})();
