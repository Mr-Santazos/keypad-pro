// Tabla de códigos de tecla que entiende el firmware (Arduino Keyboard.h).
// En el JSON, cada valor de `cmds` es un byte que se pasa tal cual a Keyboard.press().
//  - 128..135  modificadores
//  - 176..218  teclas especiales y F1..F12
//  - 32..126   caracteres ASCII (Keyboard.h los traduce a la tecla de un teclado US)
//  - 14..25    acciones multimedia (firmware v2, ver MEDIA_PRESETS)
//
// Solo ofrecemos caracteres "sin Shift" (letras minúsculas, dígitos y la puntuación
// que en un teclado US se escribe sin Shift). Para un símbolo con Shift se combina
// la tecla Shift + la tecla base, que es exactamente lo que el teclado envía al PC.

export const NONE = 0;

export const MODIFIERS = [
  { code: 128, id: 'LCTRL', label: 'Ctrl' },
  { code: 129, id: 'LSHIFT', label: 'Shift' },
  { code: 130, id: 'LALT', label: 'Alt' },
  { code: 131, id: 'LGUI', label: 'Win' },
  { code: 132, id: 'RCTRL', label: 'Ctrl dcho.' },
  { code: 133, id: 'RSHIFT', label: 'Shift dcho.' },
  { code: 134, id: 'RALT', label: 'Alt Gr' },
  { code: 135, id: 'RGUI', label: 'Win dcho.' },
];

export const SPECIAL = [
  { code: 176, id: 'RETURN', label: 'Intro' },
  { code: 177, id: 'ESC', label: 'Esc' },
  { code: 178, id: 'BACKSPACE', label: 'Retroceso' },
  { code: 179, id: 'TAB', label: 'Tab' },
  { code: 32, id: 'SPACE', label: 'Espacio' },
  { code: 193, id: 'CAPS_LOCK', label: 'Bloq Mayús' },
  { code: 209, id: 'INSERT', label: 'Insert' },
  { code: 212, id: 'DELETE', label: 'Supr' },
  { code: 210, id: 'HOME', label: 'Inicio' },
  { code: 213, id: 'END', label: 'Fin' },
  { code: 211, id: 'PAGE_UP', label: 'Re Pág' },
  { code: 214, id: 'PAGE_DOWN', label: 'Av Pág' },
  { code: 218, id: 'UP', label: '↑' },
  { code: 217, id: 'DOWN', label: '↓' },
  { code: 216, id: 'LEFT', label: '←' },
  { code: 215, id: 'RIGHT', label: '→' },
];

export const FUNCTION_KEYS = Array.from({ length: 12 }, (_, i) => ({
  code: 194 + i,
  id: `F${i + 1}`,
  label: `F${i + 1}`,
}));

// Puntuación sin Shift en un teclado US, y lo que aparece en un PC configurado en español.
// El teclado físico envía la *posición* de la tecla; el PC decide el carácter.
const PUNCTUATION = [
  { code: 96, us: '`', es: 'º' },
  { code: 45, us: '-', es: "'" },
  { code: 61, us: '=', es: '¡' },
  { code: 91, us: '[', es: '` (acento)' },
  { code: 93, us: ']', es: '+' },
  { code: 92, us: '\\', es: 'ç' },
  { code: 59, us: ';', es: 'ñ' },
  { code: 39, us: "'", es: '´ (acento)' },
  { code: 44, us: ',', es: ',' },
  { code: 46, us: '.', es: '.' },
  { code: 47, us: '/', es: '-' },
];

export const LAYOUTS = { es: 'Español (España)', us: 'Inglés (EE. UU.)' };

const LETTERS = Array.from({ length: 26 }, (_, i) => {
  const ch = String.fromCharCode(97 + i);
  return { code: 97 + i, id: ch.toUpperCase(), label: ch.toUpperCase() };
});

const DIGITS = Array.from({ length: 10 }, (_, i) => ({
  code: 48 + i,
  id: `D${i}`,
  label: String(i),
}));

/** Grupos de teclas para los selectores de la interfaz. */
export function keyGroups(layout = 'es') {
  return [
    { name: 'Modificadores', keys: MODIFIERS },
    { name: 'Letras', keys: LETTERS },
    { name: 'Números', keys: DIGITS },
    { name: 'Símbolos', keys: PUNCTUATION.map((p) => ({ code: p.code, id: `P${p.code}`, label: p[layout] ?? p.us })) },
    { name: 'Especiales', keys: SPECIAL },
    { name: 'Funciones', keys: FUNCTION_KEYS },
  ];
}

const MODIFIER_CODES = new Set(MODIFIERS.map((m) => m.code));
export const isModifier = (code) => MODIFIER_CODES.has(code);

/** Etiqueta legible para un código. Devuelve null si el código no es conocido. */
export function labelFor(code, layout = 'es') {
  if (code === NONE) return null;
  if (isMediaCode(code)) return `♪ ${MEDIA_PRESETS[code - 14].name}`;
  for (const g of keyGroups(layout)) {
    const k = g.keys.find((k) => k.code === code);
    if (k) return k.label;
  }
  // Códigos ASCII válidos que no ofrecemos en los selectores (p. ej. mayúsculas o
  // símbolos con Shift escritos a mano en un JSON). Los mostramos tal cual.
  if (code > 32 && code < 127) return String.fromCharCode(code);
  return null;
}

// Acciones multimedia (firmware v2). Los códigos 14..25 están reservados: el firmware
// (pressCmd en keypad.h) los envía como teclas multimedia reales (HID Consumer Control),
// sin necesidad de ningún script en el PC.
export const MEDIA_PRESETS = [
  'Reproducir / Pausa',
  'Detener',
  'Pista anterior',
  'Pista siguiente',
  'Silenciar',
  'Subir volumen',
  'Bajar volumen',
  'Navegador: Inicio',
  'Navegador: Buscar',
  'Navegador: Favoritos',
  'Navegador: Recargar',
  'Navegador: Detener',
].map((name, i) => ({ name, code: 14 + i, combo: [14 + i] }));

export const isMediaCode = (code) => code >= 14 && code <= 25;

// Firmware antiguo: Ctrl+Shift+F1..F12, que el script Media.ahk traducía a la acción.
// Se siguen reconociendo para mostrar bien los perfiles hechos antes.
const LEGACY_MEDIA = MEDIA_PRESETS.map((p, i) => ({ name: p.name, combo: [128, 129, 194 + i] }));

const sameCombo = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).join(',') === [...b].sort((x, y) => x - y).join(',');

/** Si el combo es una acción multimedia devuelve { name, legacy }, si no null. */
export function mediaInfo(combo) {
  if (combo.length === 1 && isMediaCode(combo[0])) return { name: MEDIA_PRESETS[combo[0] - 14].name, legacy: false };
  const old = LEGACY_MEDIA.find((p) => sameCombo(p.combo, combo));
  return old ? { name: old.name, legacy: true } : null;
}

/** Nombre de la acción multimedia del combo (con aviso si es el sistema antiguo). */
export function mediaPresetName(combo) {
  const m = mediaInfo(combo);
  if (!m) return null;
  return m.legacy ? `${m.name} (Media.ahk)` : m.name;
}

/** Texto legible para un combo, p. ej. [128, 99] -> "Ctrl + C". */
export function comboLabel(combo, layout = 'es') {
  if (!combo.length) return 'Sin asignar';
  const media = mediaPresetName(combo);
  if (media) return media;
  // Modificadores primero y en orden fijo (Ctrl, Shift, Alt, Win), luego el resto tal cual.
  const ordered = [...combo.filter(isModifier).sort((a, b) => a - b), ...combo.filter((c) => !isModifier(c))];
  return ordered.map((c) => labelFor(c, layout) ?? `#${c}`).join(' + ');
}

// KeyboardEvent.code (posición física, independiente de la distribución) -> código Arduino.
// Como Keyboard.h también trabaja por posición, "pulsar la tecla en tu teclado" da
// exactamente la misma tecla que enviará el keypad.
const EVENT_CODE_MAP = {
  ControlLeft: 128, ShiftLeft: 129, AltLeft: 130, MetaLeft: 131,
  ControlRight: 132, ShiftRight: 133, AltRight: 134, MetaRight: 135,
  Enter: 176, NumpadEnter: 176, Escape: 177, Backspace: 178, Tab: 179, Space: 32,
  CapsLock: 193, Insert: 209, Delete: 212, Home: 210, End: 213, PageUp: 211, PageDown: 214,
  ArrowUp: 218, ArrowDown: 217, ArrowLeft: 216, ArrowRight: 215,
  Backquote: 96, Minus: 45, Equal: 61, BracketLeft: 91, BracketRight: 93, Backslash: 92,
  Semicolon: 59, Quote: 39, Comma: 44, Period: 46, Slash: 47,
};
for (let i = 0; i < 26; i++) EVENT_CODE_MAP[`Key${String.fromCharCode(65 + i)}`] = 97 + i;
for (let i = 0; i < 10; i++) EVENT_CODE_MAP[`Digit${i}`] = 48 + i;
for (let i = 1; i <= 12; i++) EVENT_CODE_MAP[`F${i}`] = 193 + i;

/** Código Arduino para un KeyboardEvent.code, o null si el firmware no puede enviarla. */
export function codeFromKeyboardEvent(eventCode) {
  return EVENT_CODE_MAP[eventCode] ?? null;
}
