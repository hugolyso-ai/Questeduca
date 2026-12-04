// Efeitos sonoros sintetizados via Web Audio API — sem ficheiros externos
let ctx = null;

const getCtx = () => {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};

const isEnabled = () => localStorage.getItem('questeduca_sound_effects') !== 'false';

const playTone = (freq, start, duration, type = 'sine', volume = 0.18) => {
  const audio = getCtx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(audio.destination);
  const t = audio.currentTime + start;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t);
  osc.stop(t + duration + 0.05);
};

const play = (fn) => {
  if (!isEnabled()) return;
  try { fn(); } catch { /* áudio indisponível */ }
};

// Resposta correta: dois tons ascendentes rápidos
export const playCorrect = () => play(() => {
  playTone(660, 0, 0.15);
  playTone(880, 0.12, 0.25);
});

// Resposta errada: tom grave descendente
export const playWrong = () => play(() => {
  playTone(300, 0, 0.3, 'sawtooth', 0.12);
  playTone(200, 0.15, 0.35, 'sawtooth', 0.12);
});

// Vitória: arpejo festivo
export const playVictory = () => play(() => {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => playTone(f, i * 0.12, 0.3, 'triangle', 0.16));
  playTone(1318.5, 0.55, 0.5, 'triangle', 0.14);
});

// Recompensa resgatada: brilho de moedas
export const playReward = () => play(() => {
  [880, 1174.7, 1567.98].forEach((f, i) => playTone(f, i * 0.08, 0.2, 'sine', 0.14));
  playTone(2093, 0.3, 0.35, 'sine', 0.1);
});

// Compra na loja
export const playPurchase = () => play(() => {
  playTone(520, 0, 0.12, 'square', 0.1);
  playTone(780, 0.1, 0.2, 'square', 0.1);
});

// Clique simples de interface
export const playClick = () => play(() => {
  playTone(440, 0, 0.06, 'sine', 0.08);
});
