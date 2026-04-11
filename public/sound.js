let audioCtx = null;
let enabled = localStorage.getItem('sound_enabled') !== 'false';

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

export function playClick() {
  if (!enabled) return;
  try {
    const ac = getCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, ac.currentTime);
    gain.gain.setValueAtTime(0.4, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.03);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.03);
  } catch {}
}

export function isSoundEnabled() { return enabled; }

export function toggleSound() {
  enabled = !enabled;
  localStorage.setItem('sound_enabled', enabled);
  return enabled;
}
