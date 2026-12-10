'use strict';

/* ================= Ayarlar & depolama ================= */

const DEFAULTS = {
  wpm: 140,          // dakikadaki kelime
  fontSize: 40,      // px
  lineHeight: 1.4,
  margin: 8,         // yatay kenar boşluğu, % genişlik
  markerPos: 33,     // okuma çizgisi, % yükseklik (üstte = kameraya yakın)
  font: 'system',
  align: 'center',
  bg: '#000000',
  fg: '#ffffff',
  countdown: true,
  camera: false,     // okurken ön kamerayla kayıt
};
const FONTS = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  sans: 'Helvetica, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
};
const THEMES = { classic: ['#000000', '#ffffff'], amber: ['#000000', '#ffd60a'], light: ['#ffffff', '#000000'] };
const WPM_MIN = 40, WPM_MAX = 300, WPM_STEP = 5;

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* kota dolu / gizli mod */ }
  },
};

let settings = { ...DEFAULTS, ...store.get('tp.settings', {}) };
let scripts = store.get('tp.scripts', []);
let currentId = store.get('tp.currentId', null);

const $ = (id) => document.getElementById(id);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const countWords = (text) => (text.match(/\S+/g) || []).length;

function formatTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/* ================= Hazırlık ekranı ================= */

const E = {
  root: $('editor'),
  select: $('scriptSelect'),
  title: $('title'),
  text: $('text'),
  stats: $('stats'),
  start: $('start'),
  envHint: $('envHint'),
};

const current = () => scripts.find((s) => s.id === currentId);

function scriptLabel(s) {
  const t = s.title.trim();
  if (t) return t;
  const words = s.text.trim().split(/\s+/).slice(0, 6).join(' ');
  return words || 'Adsız metin';
}

function createScript() {
  const s = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '', text: '', updatedAt: Date.now() };
  scripts.unshift(s);
  currentId = s.id;
  saveScripts();
}

function saveScripts() {
  store.set('tp.scripts', scripts);
  store.set('tp.currentId', currentId);
}

function renderEditor() {
  const s = current();
  E.select.replaceChildren(...scripts.map((x) => new Option(scriptLabel(x), x.id)));
  E.select.value = currentId;
  E.title.value = s.title;
  E.text.value = s.text;
  updateStats();
}

function updateStats() {
  const words = countWords(E.text.value);
  E.start.disabled = words === 0;
  E.stats.textContent = words
    ? `${words.toLocaleString('tr-TR')} kelime · tahmini süre ${formatTime((words / settings.wpm) * 60)} (${settings.wpm} WPM)`
    : 'Henüz metin yok.';
}

let saveTimer = 0;
function onEdit() {
  const s = current();
  s.title = E.title.value;
  s.text = E.text.value;
  s.updatedAt = Date.now();
  updateStats();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 500);
}
function flush() {
  clearTimeout(saveTimer);
  saveScripts();
  const opt = E.select.selectedOptions[0];
  if (opt) opt.text = scriptLabel(current());
}

E.title.addEventListener('input', onEdit);
E.text.addEventListener('input', onEdit);
E.select.addEventListener('change', () => {
  flush();
  currentId = E.select.value;
  saveScripts();
  renderEditor();
});
$('newScript').addEventListener('click', () => {
  flush();
  createScript();
  renderEditor();
  E.text.focus();
});
$('deleteScript').addEventListener('click', () => {
  const s = current();
  if ((s.text.trim() || s.title.trim()) && !confirm(`"${scriptLabel(s)}" silinsin mi?`)) return;
  scripts = scripts.filter((x) => x !== s);
  if (!scripts.length) createScript();
  currentId = scripts[0].id;
  saveScripts();
  renderEditor();
});
E.start.addEventListener('click', openPrompter);

/* --- ayar formu: data-key ile genel bağlama --- */

const settingInputs = document.querySelectorAll('[data-key]');
const FORMAT = {
  wpm: (v) => `${v} WPM`,
  fontSize: (v) => `${v} px`,
  lineHeight: (v) => v.toFixed(1),
  margin: (v) => `%${v}`,
  markerPos: (v) => `%${v}`,
};

function readInput(input) {
  if (input.type === 'checkbox') return input.checked;
  if (input.type === 'range' || input.type === 'number') return Number(input.value);
  return input.value;
}

function syncInputs() {
  settingInputs.forEach((input) => {
    const v = settings[input.dataset.key];
    if (input.type === 'checkbox') input.checked = v;
    else if (input.type === 'radio') input.checked = input.value === v;
    else input.value = v;
  });
  document.querySelectorAll('output[data-for]').forEach((out) => {
    out.textContent = FORMAT[out.dataset.for](settings[out.dataset.for]);
  });
}

function setSettings(patch) {
  Object.assign(settings, patch);
  store.set('tp.settings', settings);
  syncInputs();
  applySettings();
  updateStats();
}

settingInputs.forEach((input) => {
  const evt = ['checkbox', 'radio'].includes(input.type) || input.tagName === 'SELECT' ? 'change' : 'input';
  input.addEventListener(evt, () => setSettings({ [input.dataset.key]: readInput(input) }));
});
document.querySelectorAll('[data-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const [bg, fg] = THEMES[btn.dataset.theme];
    setSettings({ bg, fg });
  });
});

function applySettings() {
  const st = document.documentElement.style;
  st.setProperty('--bg', settings.bg);
  st.setProperty('--fg', settings.fg);
  st.setProperty('--font', FONTS[settings.font] || FONTS.system);
  st.setProperty('--size', `${settings.fontSize}px`);
  st.setProperty('--lh', settings.lineHeight);
  st.setProperty('--align', settings.align);
  st.setProperty('--margin', `${settings.margin}%`);
  if (!P.root.hidden) relayout();
}

/* ================= Teleprompter ekranı ================= */

const P = {
  root: $('prompter'),
  viewport: $('viewport'),
  content: $('content'),
  text: $('scriptText'),
  shade: $('shade'),
  marker: $('marker'),
  countdown: $('countdown'),
  controls: $('controls'),
  speed: $('speedLabel'),
  remaining: $('remainingLabel'),
};

// Kaydırma durumu. y = metnin ne kadar yukarı kaydığı (px, ondalıklı).
let y = 0, maxY = 0, pxPerSec = 0, offsetY = 0, words = 0;
let playing = false, counting = false, dragging = false;
let raf = 0, last = 0, lastInfo = 0, countdownTimer = 0;

function openPrompter() {
  flush();
  const text = current().text.trim();
  words = countWords(text);
  if (!words) return;

  P.text.textContent = text;
  E.root.hidden = true;
  P.root.hidden = false;
  document.body.classList.add('prompting');
  enterFullscreen(); // kullanıcı tıklaması içinde çağrılmalı
  lockScreen();

  y = 0;
  layout();
  render(true);
  showControls();
  if (settings.camera) cameraOn();
}

function closePrompter() {
  pause();
  cameraOff(); // kayıt sürüyorsa durur, kayıt penceresi editörün üstünde açılır
  releaseScreen();
  exitFullscreen();
  P.root.hidden = true;
  E.root.hidden = false;
  document.body.classList.remove('prompting');
  P.text.textContent = '';
}

/**
 * Ölçüleri hesaplar. Satır i'nin merkezi okuma çizgisine y = i * satırYüksekliği'nde gelir;
 * böylece y=0'da ilk satır, y=maxY'de son satır çizginin üstündedir.
 * Hız WPM'den türetilir: metnin piksel yüksekliği / kelime sayısı = kelime başına piksel.
 */
function layout() {
  const vh = P.viewport.clientHeight;
  const linePx = settings.fontSize * settings.lineHeight;
  const markerY = Math.round((vh * settings.markerPos) / 100);
  const textH = P.text.offsetHeight;

  offsetY = markerY - linePx / 2;
  maxY = Math.max(0, textH - linePx);
  pxPerSec = (settings.wpm / 60) * (textH / words);

  P.marker.style.top = `${markerY}px`;
  P.shade.style.height = `${Math.max(0, markerY - linePx * 0.6)}px`;
}

function relayout() {
  const progress = maxY ? y / maxY : 0;
  layout();
  y = progress * maxY;
  render(true);
}

function render(forceInfo = false) {
  P.content.style.transform = `translate3d(0, ${offsetY - y}px, 0)`;
  const now = performance.now();
  if (forceInfo || now - lastInfo > 250) { // etiketleri her karede değil, saniyede 4 kez güncelle
    lastInfo = now;
    P.speed.textContent = `${settings.wpm} WPM`;
    const left = maxY ? 1 - y / maxY : 0;
    P.remaining.textContent = formatTime(((left * words) / settings.wpm) * 60);
  }
}

// Zaman tabanlı döngü: kare atlansa da hız sabit kalır, sıçrama olmaz.
function frame(now) {
  const dt = clamp(now - last, 0, 100) / 1000;
  last = now;
  if (!dragging) {
    y += pxPerSec * dt;
    if (y >= maxY) {
      y = maxY;
      pause();
      return;
    }
    render();
  }
  raf = requestAnimationFrame(frame);
}

function play() {
  if (playing) return;
  counting = false;
  playing = true;
  P.root.classList.add('playing');
  last = performance.now();
  raf = requestAnimationFrame(frame);
  showControls();
}

function pause() {
  cancelCountdown();
  if (playing) {
    playing = false;
    cancelAnimationFrame(raf);
  }
  P.root.classList.remove('playing');
  render(true);
  showControls();
}

function toggle() {
  if (playing || counting) return pause();
  if (y >= maxY) { y = 0; render(true); } // sondaysa baştan
  if (y <= 0 && settings.countdown) startCountdown();
  else play();
}

function reset() {
  pause();
  y = 0;
  render(true);
}

function seekLines(n) {
  y = clamp(y + n * settings.fontSize * settings.lineHeight, 0, maxY);
  render(true);
}

function changeSpeed(delta) {
  setSettings({ wpm: clamp(settings.wpm + delta, WPM_MIN, WPM_MAX) });
  showControls();
}

function startCountdown() {
  counting = true;
  P.root.classList.add('playing');
  P.countdown.hidden = false;
  let n = 3;
  const tick = () => {
    if (n === 0) {
      P.countdown.hidden = true;
      play();
      return;
    }
    P.countdown.textContent = n--;
    countdownTimer = setTimeout(tick, 1000);
  };
  tick();
}

function cancelCountdown() {
  if (!counting) return;
  clearTimeout(countdownTimer);
  counting = false;
  P.countdown.hidden = true;
}

/* --- kontrol çubuğu: oynarken soluklaşır --- */

let hideTimer = 0, controlsWereIdle = false;
function showControls() {
  P.controls.classList.remove('idle');
  clearTimeout(hideTimer);
  if (playing || counting) hideTimer = setTimeout(() => P.controls.classList.add('idle'), 2500);
}

// Soluk çubuğa ilk dokunuş sadece görünür yapar; çekim sırasında yanlışlıkla basılmasın.
P.controls.addEventListener('pointerdown', () => {
  controlsWereIdle = P.controls.classList.contains('idle');
  showControls();
});
P.controls.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  btn.blur(); // odakta kalırsa Boşluk/Enter butonu da tetikler → çift işlem
  if (controlsWereIdle) { controlsWereIdle = false; return; }
  ({
    toggle,
    reset,
    slower: () => changeSpeed(-WPM_STEP),
    faster: () => changeSpeed(WPM_STEP),
    exit: closePrompter,
  })[btn.dataset.act]();
});

/* --- metne dokun = başlat/duraklat, sürükle = konum ayarla --- */

let ptr = null;
P.viewport.addEventListener('pointerdown', (e) => {
  ptr = { id: e.pointerId, startY: e.clientY, startPos: y, moved: false };
  P.viewport.setPointerCapture(e.pointerId);
  showControls();
});
P.viewport.addEventListener('pointermove', (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const d = e.clientY - ptr.startY;
  if (!ptr.moved && Math.abs(d) > 10) { ptr.moved = true; dragging = true; }
  if (ptr.moved) {
    y = clamp(ptr.startPos - d, 0, maxY);
    render(true);
  }
});
P.viewport.addEventListener('pointerup', (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  if (!ptr.moved) toggle();
  ptr = null;
  dragging = false;
});
P.viewport.addEventListener('pointercancel', () => { ptr = null; dragging = false; });
P.viewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  y = clamp(y + e.deltaY, 0, maxY);
  render(true);
}, { passive: false });

/* --- klavye / Bluetooth kumanda --- */

document.addEventListener('keydown', (e) => {
  if (P.root.hidden || !R.dialog.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  const actions = {
    ' ': toggle, Enter: toggle, k: toggle, b: toggle, '.': toggle, // sunum kumandalarının "karart" tuşu
    ArrowUp: () => changeSpeed(WPM_STEP), PageUp: () => changeSpeed(WPM_STEP),
    ArrowDown: () => changeSpeed(-WPM_STEP), PageDown: () => changeSpeed(-WPM_STEP),
    ArrowLeft: () => seekLines(-2), ArrowRight: () => seekLines(2),
    Home: reset, r: reset, R: reset,
    Escape: closePrompter,
  };
  const fn = actions[e.key];
  if (!fn) return;
  e.preventDefault();
  if (!e.repeat || e.key.startsWith('Arrow') || e.key.startsWith('Page')) fn();
});

/* --- ekran boyutu değişince (döndürme, tam ekran, adres çubuğu) konumu koru --- */

let resizeQueued = false;
window.addEventListener('resize', () => {
  if (P.root.hidden || resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => { resizeQueued = false; relayout(); });
});

/* ================= Ekran açık kalsın & tam ekran ================= */

let wakeLock = null;
async function lockScreen() {
  if (!('wakeLock' in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* düşük pil modu vb. */ }
}
function releaseScreen() {
  if (wakeLock) wakeLock.release().catch(() => {});
  wakeLock = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flush();
    if (!P.root.hidden) pause(); // arka plana geçerse metin kaçmasın
    stopRecording();             // arka planda kamera kesilir; o ana kadarki kayıt korunur
  } else if (!P.root.hidden) {
    lockScreen(); // sistem kilidi sekme gizlenince bırakır; geri alınmalı
    if (stream && stream.getVideoTracks().some((t) => t.readyState === 'ended')) {
      cameraOff();
      cameraOn();
    }
  }
});

/* ================= Kamera & kayıt ================= */

const R = {
  panel: $('cam'),
  video: $('camPreview'),
  record: $('recordBtn'),
  time: $('recTime'),
  dialog: $('recDialog'),
  playback: $('recPlayback'),
  info: $('recInfo'),
  save: $('recSave'),
  close: $('recClose'),
};

// Safari mp4 kaydeder; Chrome sürümüne göre mp4 veya webm.
const MIME_TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const canRecord = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

let stream = null, recorder = null, chunks = [], recStart = 0, recTimer = 0;
let recording = null; // { blob, url, name, saved }

async function cameraOn() {
  if (stream) return;
  if (!canRecord) {
    alert('Bu tarayıcıda kamera ile kayıt yapılamıyor (HTTPS bağlantı gerekir).');
    return;
  }
  // Kamera sensör formatları yataydır (1920×1080); telefon dikeyken tarayıcı görüntüyü kendisi döndürür.
  // Dikey ölçü (1080×1920) istemek bazı cihazlarda düşük çözünürlüklü bir formata düşürüyor.
  const video = { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
  try {
    try {
      // hoparlörden ses çalmıyoruz; yankı giderme sesi boğuklaştırır
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: false } });
    } catch (err) {
      if (err.name === 'NotAllowedError') throw err;
      stream = await navigator.mediaDevices.getUserMedia({ video }); // mikrofon yok/meşgul: sessiz kayıt
      alert('Mikrofon kullanılamıyor; video sessiz kaydedilecek.');
    }
  } catch (err) {
    stream = null;
    alert(err.name === 'NotAllowedError'
      ? 'Kamera/mikrofon izni verilmedi. Tarayıcı ayarlarından izin verip tekrar deneyin.'
      : `Kamera açılamadı: ${err.message || err.name}`);
    return;
  }
  if (P.root.hidden) { cameraOff(); return; } // izin beklenirken ekrandan çıkıldıysa
  await ensureFullHd(stream.getVideoTracks()[0], video);
  R.video.srcObject = stream;
  R.video.play().catch(() => {});
  P.root.classList.add('camera');
  showResolution();
}

const shortSide = (track) => { const s = track.getSettings(); return Math.min(s.width || 0, s.height || 0); };

// 1080p gelmediyse ters yönü dene; hangisi daha yüksekse onda kal.
async function ensureFullHd(track, base) {
  if (!track || shortSide(track) >= 1080) return;
  const before = shortSide(track);
  try {
    await track.applyConstraints({ ...base, width: { ideal: 1080 }, height: { ideal: 1920 } });
    if (shortSide(track) < before) await track.applyConstraints(base);
  } catch { /* desteklenmiyorsa mevcut çözünürlükle devam */ }
}

// Kayıt butonunda gerçek çözünürlük: "KAYIT · 1080p"
function showResolution() {
  const track = stream && stream.getVideoTracks()[0];
  const p = track ? shortSide(track) : 0;
  R.time.textContent = p ? `KAYIT · ${p}p` : 'KAYIT';
}

function cameraOff() {
  stopRecording();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  R.video.srcObject = null;
  P.root.classList.remove('camera');
}

function startRecording() {
  if (!stream || recorder) return;
  const mimeType = MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 12_000_000 } : undefined);
  } catch {
    recorder = new MediaRecorder(stream);
  }
  chunks = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = finishRecording;
  recorder.start(1000); // saniyelik parçalar: beklenmedik kesintide en fazla 1 sn kaybolur
  recStart = Date.now();
  P.root.classList.add('recording');
  updateRecTime();
  recTimer = setInterval(updateRecTime, 500);
}

function stopRecording() {
  if (recorder && recorder.state !== 'inactive') recorder.stop();
}

function updateRecTime() {
  R.time.textContent = formatTime((Date.now() - recStart) / 1000);
}

function finishRecording() {
  const type = (recorder && recorder.mimeType) || (chunks[0] && chunks[0].type) || 'video/mp4';
  const blob = new Blob(chunks, { type });
  const seconds = (Date.now() - recStart) / 1000;
  recorder = null;
  chunks = [];
  clearInterval(recTimer);
  P.root.classList.remove('recording');
  showResolution();
  if (blob.size) showRecording(blob, seconds);
}

// Kayıt butonu: kaydı ve kaydırmayı (gerekirse geri sayımla) birlikte başlatır.
function toggleRecording() {
  if (recorder) {
    stopRecording();
    pause();
    return;
  }
  startRecording();
  if (recorder && !playing && !counting) toggle();
}

function showRecording(blob, seconds) {
  discardRecording();
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  recording = { blob, url: URL.createObjectURL(blob), name: `teleprompter-${stamp}.${ext}`, saved: false };
  R.playback.src = recording.url;
  const info = `${formatTime(seconds)} · ${(blob.size / 1048576).toFixed(1)} MB · ${ext.toUpperCase()}`;
  R.info.textContent = info;
  R.playback.onloadedmetadata = () => {
    const { videoWidth: w, videoHeight: h } = R.playback;
    if (w) R.info.textContent = `${info} · ${w}×${h}`;
  };
  R.dialog.hidden = false;
}

function discardRecording() {
  if (!recording) return;
  R.playback.removeAttribute('src');
  R.playback.load();
  URL.revokeObjectURL(recording.url);
  recording = null;
}

async function saveRecording() {
  const file = new File([recording.blob], recording.name, { type: recording.blob.type });
  // Mobilde paylaşım menüsü: iPhone'da "Videoyu Kaydet" ile doğrudan Fotoğraflar'a.
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      recording.saved = true;
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = recording.url;
  a.download = recording.name;
  document.body.append(a);
  a.click();
  a.remove();
  recording.saved = true;
}

R.record.addEventListener('click', () => { R.record.blur(); toggleRecording(); });
R.video.addEventListener('click', () => R.panel.classList.toggle('mini')); // önizlemeyi küçült/büyüt
R.save.addEventListener('click', saveRecording);
R.close.addEventListener('click', () => {
  if (recording && !recording.saved && !confirm('Video kaydedilmedi. Silinsin mi?')) return;
  discardRecording();
  R.dialog.hidden = true;
});

function enterFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || document.fullscreenElement || document.webkitFullscreenElement) return;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    if (p && p.catch) p.catch(() => {});
  } catch { /* iPhone Safari: desteklemez, ana ekrana ekleme ile çözülür */ }
}
function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
}

/* ================= Başlangıç ================= */

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const hints = [];
if (isIOS && !isStandalone) hints.push('Tam ekran için Safari\'de Paylaş → "Ana Ekrana Ekle" ile uygulamayı ekleyip oradan açın.');
if (!canRecord) {
  document.querySelector('[data-key="camera"]').disabled = true;
  hints.push('Kamera ile kayıt bu bağlantıda kullanılamıyor (HTTPS gerekir).');
}
if (!('wakeLock' in navigator)) hints.push('Bu tarayıcı ekranı açık tutmayı desteklemiyor; çekimden önce cihazın otomatik kilit süresini uzatın.');
if (hints.length) { E.envHint.textContent = hints.join(' '); E.envHint.hidden = false; }

if (!scripts.length) createScript();
if (!current()) currentId = scripts[0].id;
renderEditor();
syncInputs();
applySettings();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
