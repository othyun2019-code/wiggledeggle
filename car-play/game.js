const element = id => document.getElementById(id);
const scene = element('scene');
const status = element('status');
const mic = element('mic');
const replay = element('replay');
const sensitivity = element('sensitivity');
const initialHint = '마이크를 켜고 작은 목소리로 “아~” 해 봐요.';
let trip = 0;
let microphone = null;

function load(key) {
  try { return localStorage.getItem('wiggle-car-' + key); }
  catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem('wiggle-car-' + key, value); }
  catch { /* Keep playing when storage is unavailable. */ }
}

sensitivity.value = ['0.012', '0.028', '0.05'].includes(load('sensitivity'))
  ? load('sensitivity') : '0.012';
sensitivity.addEventListener('change', () => save('sensitivity', sensitivity.value));
element('settingsOpen').addEventListener('click', () => {
  stopMicrophone();
  element('settings').showModal();
});

const art = ['⭐', '🐰', '🥕', '🦆', '🚗', '🌼', '🚒', '🌈'];
const dateKey = () => 'stickers-' + new Date().toLocaleDateString('sv-SE');
let stickerDay = dateKey();
let stickerCount = Number(load(stickerDay)) || 0;
let stickerPage = 0;

function updateStickerCount(earned = false) {
  if (dateKey() !== stickerDay) {
    stickerDay = dateKey();
    stickerCount = Number(load(stickerDay)) || 0;
  }
  if (earned) {
    stickerCount = Math.max(stickerCount, Number(load(stickerDay)) || 0) + 1;
    save(stickerDay, stickerCount);
  }
  element('stickerCount').textContent = stickerCount + '개';
}

function renderStickerPage() {
  const last = Math.max(0, Math.ceil(stickerCount / 10) - 1);
  stickerPage = Math.max(0, Math.min(last, stickerPage));
  element('pages').textContent = (stickerPage + 1) + ' / ' + (last + 1);
  element('prevPage').disabled = stickerPage === 0;
  element('nextPage').disabled = stickerPage === last;
  const tiles = Array.from({ length: 10 }, (_, index) => {
    const tile = document.createElement('span');
    const number = stickerPage * 10 + index;
    tile.textContent = number < stickerCount ? art[number % art.length] : '☆';
    return tile;
  });
  element('stickers').replaceChildren(...tiles);
}

updateStickerCount();
element('stickerOpen').addEventListener('click', () => {
  stopMicrophone();
  updateStickerCount();
  stickerPage = 0;
  renderStickerPage();
  element('stickerBook').showModal();
});
element('prevPage').addEventListener('click', () => { stickerPage--; renderStickerPage(); });
element('nextPage').addEventListener('click', () => { stickerPage++; renderStickerPage(); });

function resetTrip() {
  trip = 0;
  scene.classList.remove('passed', 'delivered');
  scene.style.setProperty('--progress', '0');
  element('cargo').hidden = false;
  mic.hidden = false;
  replay.hidden = true;
  status.textContent = microphone ? '소리를 내면 다시 출발해요.' : initialHint;
}

function advance(distance) {
  if (trip === 1) return;
  trip = Math.min(1, trip + distance);
  scene.style.setProperty('--progress', trip);
  if (trip >= 0.48 && !scene.classList.contains('passed')) {
    scene.classList.add('passed');
    status.textContent = '오리가 인사하러 나왔어요!';
  }
  if (trip === 1) {
    stopMicrophone('배달 성공! 토끼가 당근을 받았어요.');
    scene.classList.add('delivered');
    element('cargo').hidden = true;
    mic.hidden = true;
    replay.hidden = false;
    replay.focus({ preventScroll: true });
    updateStickerCount(true);
  }
}

function stopMicrophone(message = trip ? '마이크를 다시 켜면 이어서 갈 수 있어요.' : initialHint) {
  const session = microphone;
  if (!session) return;
  microphone = null;
  cancelAnimationFrame(session.frame);
  session.stream?.getTracks().forEach(track => track.stop());
  void session.context.close().catch(() => {});
  mic.textContent = '🎙️ 마이크 켜기';
  status.textContent = message;
}

function listen(session, analyser) {
  const samples = new Float32Array(analyser.fftSize);
  let previousTime;
  let hearing = false;
  let lastSound = -Infinity;
  function read(now) {
    if (microphone !== session) return;
    const elapsed = previousTime === undefined ? 0 : Math.min(50, now - previousTime);
    previousTime = now;
    analyser.getFloatTimeDomainData(samples);
    let power = 0;
    for (const sample of samples) power += sample * sample;
    const volume = Math.sqrt(power / samples.length);
    const threshold = Number(sensitivity.value);
    if (volume >= threshold * (hearing ? 0.8 : 1)) {
      lastSound = now;
      // Each new sound gives a small nudge. Continuing speed is independent of volume.
      advance((hearing ? 0 : 0.12) + elapsed / 1450);
      hearing = true;
    } else if (now - lastSound > 100) {
      hearing = false;
    }
    if (microphone === session) session.frame = requestAnimationFrame(read);
  }
  session.frame = requestAnimationFrame(read);
}

async function startMicrophone() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!navigator.mediaDevices?.getUserMedia || !AudioEngine) {
    status.textContent = '이 브라우저에서는 마이크를 쓸 수 없어요.';
    return;
  }
  let session;
  try {
    session = { context: new AudioEngine() };
    microphone = session;
    mic.textContent = '취소';
    status.textContent = '브라우저에서 마이크 사용을 허용해 주세요.';
    const resumed = session.context.resume().catch(() => {});
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, autoGainControl: false },
      video: false
    });
    if (microphone !== session) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    session.stream = stream;
    await resumed;
    if (microphone !== session) return;
    if (session.context.state !== 'running') throw new Error('Audio processing unavailable');
    const analyser = session.context.createAnalyser();
    analyser.fftSize = 1024;
    session.context.createMediaStreamSource(stream).connect(analyser);
    for (const track of stream.getAudioTracks()) {
      track.addEventListener('ended', () => {
        if (microphone === session) stopMicrophone('마이크가 끊겼어요. 다시 켜면 이어서 갈 수 있어요.');
      });
    }
    mic.textContent = '마이크 끄기';
    status.textContent = '듣고 있어요. 작은 목소리로 “아~” 해 봐요.';
    listen(session, analyser);
  } catch (error) {
    const message = error.name === 'NotAllowedError'
      ? '마이크 사용을 허용한 뒤 다시 눌러 주세요.'
      : '마이크 연결을 확인하고 다시 눌러 주세요.';
    if (!session) status.textContent = message;
    else if (microphone === session) stopMicrophone(message);
  }
}

mic.addEventListener('click', () => {
  if (microphone) stopMicrophone();
  else void startMicrophone();
});
replay.addEventListener('click', () => {
  resetTrip();
  mic.focus({ preventScroll: true });
  void startMicrophone();
});
const carChoices = document.querySelectorAll('[data-car]');
for (const choice of carChoices) {
  choice.addEventListener('click', () => {
    for (const option of carChoices) option.setAttribute('aria-pressed', String(option === choice));
    element('vehicle').textContent = choice.dataset.car;
    scene.classList.toggle('rail', choice.dataset.track === 'rail');
  });
}
window.addEventListener('pagehide', () => stopMicrophone());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopMicrophone();
});
scene.addEventListener('contextmenu', event => event.preventDefault());
document.addEventListener('dragstart', event => event.preventDefault());
