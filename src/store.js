// Guarda los perfiles en el navegador para no perder el trabajo al recargar.
import { fromFirmwareJson, toFirmwareJson, PROFILE_SLOTS, PROTECTED_PROFILES, isProtected, isBlank } from './profile.js';
import { DEFAULT_PROFILES } from './defaults.js';

const KEY = 'keypad-pro:v1';

/** Perfil original del firmware para un hueco. */
export const defaultProfile = (number) => ({ ...fromFirmwareJson(DEFAULT_PROFILES[number]), number });

function restoreSlot(number, raw) {
  if (!raw) return defaultProfile(number);
  let p;
  try {
    p = { ...fromFirmwareJson(raw), number };
  } catch {
    return defaultProfile(number);
  }
  // Huecos vacíos de versiones anteriores de la web (antes no se cargaban los perfiles del firmware).
  const oldDefaultName = number === 5 ? 'Mouse' : `Perfil ${number + 1}`;
  if (isBlank(p) && p.name === oldDefaultName) return defaultProfile(number);
  if (isProtected(number)) {
    // Un perfil protegido nunca puede quedar vacío ni cambiar de nombre.
    if (isBlank(p)) return defaultProfile(number);
    p.name = PROTECTED_PROFILES[number];
  }
  return p;
}

export function loadState() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch { /* datos corruptos: empezamos de los perfiles del firmware */ }
  const profiles = {};
  for (const s of PROFILE_SLOTS) profiles[s.number] = restoreSlot(s.number, saved.profiles?.[s.number]);
  return {
    profiles,
    current: PROFILE_SLOTS.some((s) => s.number === saved.current) ? saved.current : 0,
    layout: saved.layout === 'us' ? 'us' : 'es',
  };
}

export function saveState(state) {
  const profiles = {};
  for (const [n, p] of Object.entries(state.profiles)) profiles[n] = toFirmwareJson(p);
  localStorage.setItem(KEY, JSON.stringify({ profiles, current: state.current, layout: state.layout }));
}
