(() => {
  'use strict';

  // Strip geometry is based on a 2 x 3 inch print at 600 dpi. Adjust here to restyle.
  const DESIGN = {
    width: 1200, height: 1800, paper: '#fbf8f0', ink: '#477ca4', photoGap: 24,
    sideMargin: 78, topMargin: 76, footerHeight: 185, border: '#e6dccd',
    caption: "Michelle's Golden Birthday", date: true, photoFit: 'cover'
  };
  const byId = id => document.getElementById(id);
  const screens = ['gate', 'home', 'capture', 'result'].map(byId);
  const state = { stream: null, photos: [], stripUrl: null, timer: null, cancelWait: null, runToken: 0 };
  const video = byId('camera');

  function showScreen(name) {
    screens.forEach(screen => { screen.hidden = screen.id !== name; });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function clearSession() {
    state.runToken++;
    if (state.cancelWait) state.cancelWait();
    if (state.stream) state.stream.getTracks().forEach(track => track.stop());
    state.stream = null;
    video.srcObject = null;
    state.photos.forEach(url => URL.revokeObjectURL(url));
    state.photos = [];
    if (state.stripUrl) URL.revokeObjectURL(state.stripUrl);
    state.stripUrl = null;
    byId('strip-image').removeAttribute('src');
    byId('countdown-overlay').hidden = true;
    byId('shot-badge').hidden = true;
    byId('capture-error').hidden = true;
    byId('share-status').textContent = '';
  }
  function selectedDelay() {
    return Number(document.querySelector('input[name="countdown"]:checked')?.value || 7);
  }
  function setCaptureError(message) {
    clearTimeout(state.timer);
    byId('countdown-overlay').hidden = true;
    if (state.stream) state.stream.getTracks().forEach(track => track.stop());
    state.stream = null;
    video.srcObject = null;
    byId('capture-error').textContent = message;
    byId('capture-error').hidden = false;
    byId('capture-status').textContent = 'We couldn’t start the photo session.';
  }
  async function startSession() {
    clearSession();
    const token = state.runToken;
    showScreen('capture');
    byId('capture-status').textContent = 'Getting the camera ready…';
    if (!navigator.mediaDevices?.getUserMedia) {
      setCaptureError('This browser can’t access a camera. Try the latest Safari or Chrome on an HTTPS connection.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'user' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      if (token !== state.runToken) { stream.getTracks().forEach(track => track.stop()); return; }
      state.stream = stream;
      video.srcObject = state.stream;
      await new Promise((resolve, reject) => {
        if (video.readyState >= 2) return resolve();
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('The camera preview could not be started.'));
        setTimeout(() => reject(new Error('The camera took too long to start.')), 12000);
      });
      await video.play();
      if (token !== state.runToken) return;
      byId('capture-error').hidden = true;
      byId('capture-status').textContent = 'Your camera is ready. Let’s make two photos.';
      await wait(450);
      if (token === state.runToken) runShot(0, token);
    } catch (error) {
      if (token !== state.runToken) return;
      const denied = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError';
      const unavailable = error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError';
      setCaptureError(denied
        ? 'Camera access is off. Allow camera access for this site in your browser settings, then tap Start again.'
        : unavailable
          ? 'We couldn’t find a camera connected to this device.'
          : `${error?.message || 'The camera could not be opened.'} Check that no other app is using it, then try again.`);
    }
  }
  const wait = ms => new Promise(resolve => {
    state.timer = setTimeout(() => { state.timer = null; state.cancelWait = null; resolve(); }, ms);
    state.cancelWait = () => { clearTimeout(state.timer); state.timer = null; state.cancelWait = null; resolve(); };
  });
  async function runShot(index, token) {
    if (token !== state.runToken) return;
    const total = Number(document.querySelector('input[name="countdown"]:checked')?.value || 7);
    byId('shot-badge').textContent = `Photo ${index + 1} of 2`;
    byId('shot-badge').hidden = false;
    byId('capture-status').textContent = index === 0 ? 'First photo coming up!' : 'One more… you’ve got this!';
    const overlay = byId('countdown-overlay');
    const number = byId('countdown-number');
    overlay.hidden = false;
    for (let count = total; count > 0; count--) {
      if (token !== state.runToken) return;
      number.textContent = count;
      await wait(1000);
    }
    if (token !== state.runToken) return;
    number.textContent = '♥';
    let blob;
    try { blob = await captureFrame(); }
    catch (error) { if (token === state.runToken) setCaptureError(error?.message || 'The photo could not be captured.'); return; }
    if (token !== state.runToken) return;
    state.photos.push(URL.createObjectURL(blob));
    if (index === 0) {
      byId('capture-status').textContent = 'Lovely! Get ready for photo two.';
      await wait(950);
      if (token === state.runToken) runShot(1, token);
      return;
    }
    overlay.hidden = true;
    byId('capture-status').textContent = 'Putting your little strip together…';
    await wait(350);
    if (token !== state.runToken) return;
    try { await makeStrip(token); }
    catch (error) { setCaptureError(`We couldn’t make the photo strip: ${error?.message || 'please try again.'}`); }
  }
  function captureFrame() {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const width = video.videoWidth, height = video.videoHeight;
      if (!width || !height) return reject(new Error('The camera hasn’t provided a photo yet.'));
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      context.translate(width, 0); context.scale(-1, 1); // Match the mirrored selfie preview.
      context.drawImage(video, 0, 0, width, height);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The photo could not be saved.')), 'image/jpeg', .94);
    });
  }
  function roundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath(); ctx.roundRect(x, y, width, height, radius);
  }
  function drawHeart(ctx, cx, cy, size) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(size / 32, size / 32); ctx.beginPath();
    ctx.moveTo(0, 25); ctx.bezierCurveTo(-37, 0, -14, -20, 0, -5); ctx.bezierCurveTo(14, -20, 37, 0, 0, 25);
    ctx.stroke(); ctx.restore();
  }
  function drawStar(ctx, cx, cy, radius) {
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? radius * .44 : radius; const a = -Math.PI / 2 + i * Math.PI / 5; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke();
  }
  function drawTape(ctx, x, y, w, h, rotation) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.globalAlpha = .82; ctx.fillStyle = '#b5d0df'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#eef5f7'; ctx.lineWidth = 18;
    for (let i = -w; i < w; i += 38) { ctx.beginPath(); ctx.moveTo(i, -h / 2); ctx.lineTo(i + h, h / 2); ctx.stroke(); }
    ctx.restore();
  }
  async function makeStrip(token) {
    const canvas = byId('work-canvas'), ctx = canvas.getContext('2d');
    const d = DESIGN, x = d.sideMargin, width = d.width - 2 * d.sideMargin, top = d.topMargin;
    const photoHeight = (d.height - top - d.footerHeight - d.photoGap - top) / 2;
    canvas.width = d.width; canvas.height = d.height;
    ctx.fillStyle = d.paper; ctx.fillRect(0, 0, d.width, d.height);
    ctx.strokeStyle = d.border; ctx.lineWidth = 3; ctx.strokeRect(12, 12, d.width - 24, d.height - 24);
    // Thin, hand-stitched side guides frame the photos without taking away print area.
    ctx.save(); ctx.setLineDash([10, 18]); ctx.lineWidth = 4; ctx.strokeStyle = '#a8c5d5';
    for (const px of [38, d.width - 38]) { ctx.beginPath(); ctx.moveTo(px, 132); ctx.lineTo(px, d.height - d.footerHeight - 28); ctx.stroke(); }
    ctx.restore();
    for (let i = 0; i < 2; i++) {
      const image = await loadImage(state.photos[i]);
      if (token !== state.runToken) return;
      const py = top + i * (photoHeight + d.photoGap);
      ctx.fillStyle = '#e9e6df'; ctx.fillRect(x, py, width, photoHeight);
      if (d.photoFit === 'contain') {
        const ratio = Math.min(width / image.width, photoHeight / image.height);
        const dw = image.width * ratio, dh = image.height * ratio;
        ctx.drawImage(image, x + (width - dw) / 2, py + (photoHeight - dh) / 2, dw, dh);
      } else {
        const scale = Math.max(width / image.width, photoHeight / image.height);
        const sw = width / scale, sh = photoHeight / scale;
        ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, py, width, photoHeight);
      }
    }
    ctx.save(); ctx.strokeStyle = d.ink; ctx.fillStyle = d.ink; ctx.lineWidth = 6; ctx.lineCap = 'round';
    drawHeart(ctx, d.width - 87, 62, 36); drawHeart(ctx, d.width - 62, 115, 27);
    drawStar(ctx, 39, 290, 22); drawStar(ctx, d.width - 39, 1045, 22); drawStar(ctx, 57, d.height - 68, 20);
    drawTape(ctx, 126, 67, 198, 74, -.55); drawTape(ctx, d.width - 128, d.height - 68, 190, 72, -.55);
    // Footer stays compact so the two photo windows remain the focus on a 2 x 3 print.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'italic 54px Georgia, serif'; ctx.fillText(d.caption, d.width / 2, d.height - 105, d.width - 220);
    if (d.date) {
      const date = new Intl.DateTimeFormat(undefined, { month: '2-digit', day: '2-digit', year: '2-digit' }).format(new Date()).replaceAll('/', '.');
      ctx.font = '36px Georgia, serif'; ctx.fillText(`—  ${date}  —`, d.width / 2, d.height - 48);
    }
    ctx.restore();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Your browser couldn’t export the PNG.');
    if (token !== state.runToken) return;
    state.stripUrl = URL.createObjectURL(blob);
    byId('strip-image').src = state.stripUrl;
    byId('save-button').href = state.stripUrl;
    byId('save-button').download = `little-booth-${new Date().toISOString().slice(0, 10)}.png`;
    if (state.stream) state.stream.getTracks().forEach(track => track.stop());
    state.stream = null; video.srcObject = null;
    showScreen('result');
  }
  function loadImage(url) {
    return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('A captured photo could not be opened.')); image.src = url; });
  }

  byId('gate-form').addEventListener('submit', event => {
    event.preventDefault();
    const configured = window.BOOTH_PASSWORD;
    if (typeof configured !== 'string' || !configured) {
      byId('gate-error').textContent = 'Add a password in password.config.js before using the booth.';
      byId('gate-error').hidden = false; return;
    }
    if (byId('password').value === configured) { byId('gate-error').hidden = true; byId('password').value = ''; showScreen('home'); }
    else { byId('gate-error').textContent = 'That password didn’t work. Try again.'; byId('gate-error').hidden = false; byId('password').select(); }
  });
  byId('start-button').addEventListener('click', startSession);
  byId('cancel-button').addEventListener('click', () => { clearSession(); showScreen('home'); });
  byId('again-button').addEventListener('click', () => { clearSession(); showScreen('home'); });
  byId('share-button').addEventListener('click', async () => {
    const status = byId('share-status');
    if (!state.stripUrl) return;
    try {
      const response = await fetch(state.stripUrl), blob = await response.blob();
      const file = new File([blob], 'little-booth-strip.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: 'A little photo strip', text: 'A little moment, saved.' });
      else { byId('save-button').click(); status.textContent = 'Image sharing isn’t available here, so your strip was downloaded instead.'; }
    } catch (error) {
      if (error?.name === 'AbortError') return;
      status.textContent = 'Sharing isn’t available here. Use Save strip to download your PNG.';
    }
  });
})();
