// Guarda los perfiles en el navegador para no perder el trabajo al recargar.
import { emptyProfile, fromFirmwareJson, toFirmwareJson, PROFILE_SLOTS } from './profile.js';

const KEY = 'keypad-pro:v1';

export function loadState() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch { /* datos corruptos: empezamos de cero */ }
  const profiles = {};
  for (const s of PROFILE_SLOTS) {
    const raw = saved.profiles?.[s.number];
    profiles[s.number] = raw ? { ...fromFirmwareJson(raw), number: s.number } : emptyProfile(s.number, s.number === 5 ? 'Mouse' : `Perfil ${s.number + 1}`);
  }
  return {
    profiles,
    current: Number.isInteger(saved.current) ? saved.current : 0,
    layout: saved.layout === 'us' ? 'us' : 'es',
  };
}

export function saveState(state) {
  const profiles = {};
  for (const [n, p] of Object.entries(state.profiles)) profiles[n] = toFirmwareJson(p);
  localStorage.setItem(KEY, JSON.stringify({ profiles, current: state.current, layout: state.layout }));
}
