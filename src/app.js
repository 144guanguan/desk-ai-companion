import { EyesEngine, THEMES } from './eyes.js';
import { RobotAudio } from './audio.js';
import { askCompanion } from './brain.js';

const STORAGE_KEY = 'mochi-desk-companion-v1';
const AUTO_SLEEP_MS = 120_000; // 2 minutes of inactivity -> sleepy
const POMODORO_SECONDS = 25 * 60;

const loadPrefs = () => {
  try {
    return {
      sound: true,
      clock: false,
      autoSleep: true,
      themeIndex: 0,
      ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'),
    };
  } catch {
    return { sound: true, clock: false, autoSleep: true, themeIndex: 0 };
  }
};

const savePrefs = (prefs) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {}
};

// Elements
const canvas = document.getElementById('eyes-canvas');
const wakeOverlay = document.getElementById('wake-overlay');
const dock = document.getElementById('control-dock');
const dockToggle = document.getElementById('dock-toggle');
const captionEl = document.getElementById('caption');
const clockPill = document.getElementById('clock-pill');
const clockTime = document.getElementById('clock-time');
const focusPill = document.getElementById('focus-pill');
const focusTime = document.getElementById('focus-time');

const moodChips = Array.from(document.querySelectorAll('.chip[data-mood]'));
const btnTalk = document.getElementById('btn-talk');
const talkLabel = document.getElementById('talk-label');
const btnFocus = document.getElementById('btn-focus');
const focusLabel = document.getElementById('focus-label');
const btnSound = document.getElementById('btn-sound');
const btnClock = document.getElementById('btn-clock');
const btnSleepToggle = document.getElementById('btn-sleep-toggle');
const btnTheme = document.getElementById('btn-theme');
const btnFullscreen = document.getElementById('btn-fullscreen');

const prefs = loadPrefs();
const eyes = new EyesEngine(canvas);
const audio = new RobotAudio();

let woken = false;
let currentMood = 'idle';
let lastInteraction = Date.now();
let captionTimer = null;
let talkBusy = false;
let wakeLock = null;
let micPollId = null;

// Pomodoro state
let focusRemaining = 0;
let focusInterval = null;

function applyPrefsToUI() {
  audio.setEnabled(prefs.sound);
  eyes.setThemeIndex(prefs.themeIndex);
  btnSound.textContent = `音效: ${prefs.sound ? '开' : '关'}`;
  btnClock.textContent = `时钟: ${prefs.clock ? '开' : '关'}`;
  btnSleepToggle.textContent = `自动休眠: ${prefs.autoSleep ? '开' : '关'}`;
  btnTheme.textContent = `配色: ${THEMES[prefs.themeIndex].label}`;
  clockPill.classList.toggle('hidden', !prefs.clock);
}

function setMood(mood, playSound = true) {
  currentMood = mood;
  eyes.setMood(mood);
  for (const chip of moodChips) {
    chip.classList.toggle('active', chip.dataset.mood === mood);
  }
  if (playSound && woken) {
    audio.playMood(mood);
  }
}

function showCaption(text, durationMs = 3600) {
  captionEl.textContent = text;
  captionEl.classList.add('visible');
  clearTimeout(captionTimer);
  if (durationMs > 0) {
    captionTimer = setTimeout(() => {
      captionEl.classList.remove('visible');
    }, durationMs);
  }
}

function touchActivity() {
  lastInteraction = Date.now();
  if (currentMood === 'sleepy') {
    setMood(focusInterval ? 'focus' : 'idle', true);
  }
}

async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
  } catch {}
}

function formatMMSS(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  clockTime.textContent = `${hh}:${mm}`;
}

function toggleFocusTimer() {
  touchActivity();
  if (focusInterval) {
    clearInterval(focusInterval);
    focusInterval = null;
    focusRemaining = 0;
    eyes.setFocusProgress(null);
    focusPill.classList.add('hidden');
    focusLabel.textContent = '开始番茄钟';
    setMood('idle', true);
    showCaption('番茄钟已结束，休息一下吧。', 2600);
    return;
  }

  focusRemaining = POMODORO_SECONDS;
  focusPill.classList.remove('hidden');
  focusLabel.textContent = '停止番茄钟';
  focusTime.textContent = formatMMSS(focusRemaining);
  eyes.setFocusProgress(0);
  setMood('focus', true);
  showCaption('开始 25 分钟专注，我安静陪着你。', 2800);

  focusInterval = setInterval(() => {
    focusRemaining -= 1;
    if (focusRemaining <= 0) {
      clearInterval(focusInterval);
      focusInterval = null;
      eyes.setFocusProgress(null);
      focusPill.classList.add('hidden');
      focusLabel.textContent = '开始番茄钟';
      setMood('happy', false);
      audio.playComplete();
      showCaption('25 分钟完成！起来伸个懒腰、喝口水吧。', 5500);
      return;
    }
    focusTime.textContent = formatMMSS(focusRemaining);
    eyes.setFocusProgress(1 - focusRemaining / POMODORO_SECONDS);
  }, 1000);
}

async function runConversationDemo() {
  if (talkBusy) return;
  talkBusy = true;
  touchActivity();
  dock.classList.add('hidden');
  talkLabel.textContent = '倾听中...';
  setMood('listening', true);

  const micOk = await audio.startMic();
  showCaption(micOk ? '正在听你说...' : '倾听中（演示模式）...', 2600);

  if (micOk) {
    micPollId = setInterval(() => {
      eyes.setAudioLevel(audio.getMicLevel());
    }, 50);
  } else {
    micPollId = setInterval(() => {
      eyes.setAudioLevel(0.25 + Math.random() * 0.45);
    }, 120);
  }

  await new Promise((r) => setTimeout(r, 2200));
  clearInterval(micPollId);
  audio.stopMic();
  eyes.setAudioLevel(0);

  talkLabel.textContent = '思考中...';
  setMood('thinking', true);
  showCaption('让我想想...', 1400);

  await new Promise((r) => setTimeout(r, 1200));

  try {
    const reply = await askCompanion('');
    const targetMood = reply.mood || 'happy';
    setMood('speaking', false);
    audio.playMood(targetMood);
    showCaption(reply.text || '你好呀！', 3400);

    // Play TTS audio if backend returned audio_url
    if (reply.audio_url) {
      await new Promise((resolve) => {
        const el = new Audio(reply.audio_url);
        el.onended = resolve;
        el.onerror = resolve;
        el.play().catch(resolve);
      });
    } else {
      await new Promise((r) => setTimeout(r, 2800));
    }

    setMood(targetMood, false);
    await new Promise((r) => setTimeout(r, 1400));
  } catch (err) {
    setMood('shock', true);
    showCaption(`连接后端失败：${err.message}`, 3200);
    await new Promise((r) => setTimeout(r, 1800));
  } finally {
    talkLabel.textContent = '模拟对话';
    talkBusy = false;
    setMood(focusInterval ? 'focus' : 'idle', false);
  }
}

// Wake overlay
wakeOverlay.addEventListener('click', () => {
  woken = true;
  audio.unlock();
  audio.playWake();
  requestWakeLock();
  wakeOverlay.classList.add('hidden');
  eyes.triggerBoop();
  touchActivity();
});

// Dock toggle
dockToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  touchActivity();
  dock.classList.toggle('hidden');
});

// Mood chips
for (const chip of moodChips) {
  chip.addEventListener('click', () => {
    touchActivity();
    setMood(chip.dataset.mood, true);
  });
}

// Action buttons
btnTalk.addEventListener('click', runConversationDemo);
btnFocus.addEventListener('click', toggleFocusTimer);

btnSound.addEventListener('click', () => {
  prefs.sound = !prefs.sound;
  savePrefs(prefs);
  applyPrefsToUI();
  if (prefs.sound) audio.playBoop();
});

btnClock.addEventListener('click', () => {
  prefs.clock = !prefs.clock;
  savePrefs(prefs);
  applyPrefsToUI();
});

btnSleepToggle.addEventListener('click', () => {
  prefs.autoSleep = !prefs.autoSleep;
  savePrefs(prefs);
  applyPrefsToUI();
});

btnTheme.addEventListener('click', () => {
  prefs.themeIndex = (prefs.themeIndex + 1) % THEMES.length;
  savePrefs(prefs);
  applyPrefsToUI();
  audio.playBoop();
});

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

// Pointer / Touch gaze tracking & boop reaction
let pointerDown = false;
let pointerMoved = false;
let downX = 0;
let downY = 0;
let lastTapAt = 0;

canvas.addEventListener('pointerdown', (e) => {
  touchActivity();
  pointerDown = true;
  pointerMoved = false;
  downX = e.clientX;
  downY = e.clientY;
  eyes.setPointer(e.clientX, e.clientY, true);
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointerDown && e.pointerType === 'touch') return;
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) {
    pointerMoved = true;
  }
  eyes.setPointer(e.clientX, e.clientY, true);
});

canvas.addEventListener('pointerup', () => {
  pointerDown = false;
  eyes.setPointer(0, 0, false);
  if (!pointerMoved && woken) {
    const now = Date.now();
    if (now - lastTapAt < 280) {
      // Double-tap toggles control dock
      dock.classList.toggle('hidden');
    } else {
      // Single tap boops the robot!
      eyes.triggerBoop();
      audio.playBoop();
      if (currentMood === 'idle') {
        setMood('happy', false);
        setTimeout(() => {
          if (currentMood === 'happy' && !focusInterval) setMood('idle', false);
        }, 1200);
      }
    }
    lastTapAt = now;
  }
});

canvas.addEventListener('pointercancel', () => {
  pointerDown = false;
  eyes.setPointer(0, 0, false);
});

// Keyboard shortcuts on desktop
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') dock.classList.toggle('hidden');
  if (e.key === ' ') {
    e.preventDefault();
    if (!woken) wakeOverlay.click();
    else runConversationDemo();
  }
  if (e.key === 'f' || e.key === 'F') toggleFocusTimer();
  const moodKeys = {
    1: 'idle', 2: 'happy', 3: 'focus', 4: 'listening',
    5: 'thinking', 6: 'speaking', 7: 'shock', 8: 'shy',
    9: 'angry', 0: 'sleepy',
  };
  if (moodKeys[e.key]) {
    touchActivity();
    setMood(moodKeys[e.key], true);
  }
});

// Auto-sleep check
setInterval(() => {
  if (!prefs.autoSleep || !woken || talkBusy || focusInterval) return;
  if (currentMood !== 'sleepy' && Date.now() - lastInteraction > AUTO_SLEEP_MS) {
    setMood('sleepy', true);
  }
}, 5000);

// Re-acquire wake lock when returning to foreground
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && woken) {
    requestWakeLock();
  }
});

window.addEventListener('resize', () => eyes.resize());

// Clock ticker
updateClock();
setInterval(updateClock, 15_000);

// Register service worker for offline PWA support
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Init
applyPrefsToUI();
eyes.start();
