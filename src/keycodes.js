// Tabla de códigos de tecla que entiende el firmware (Arduino Keyboard.h).
// En el JSON, cada valor de `cmds` es un byte que se pasa tal cual a Keyboard.press().
//  - 128..135  modificadores
//  - 176..218  teclas especiales y F1..F12
//  - 32..126   caracteres ASCII (Keyboard.h los traduce a la tecla de un teclado US)
//  - 1..7, 11..31  teclas multimedia y de sistema (firmware v2, ver MEDIA_GROUPS)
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
  { code: 206, id: 'PRINT_SCREEN', label: 'Imp Pant' },
  { code: 207, id: 'SCROLL_LOCK', label: 'Bloq Despl' },
  { code: 208, id: 'PAUSE', label: 'Pausa' },
  { code: 237, id: 'MENU', label: 'Menú contextual' },
];

export const NUMPAD = [
  { code: 219, id: 'NUM_LOCK', label: 'Bloq Num' },
  { code: 220, id: 'KP_SLASH', label: 'Num /' },
  { code: 221, id: 'KP_ASTERISK', label: 'Num *' },
  { code: 222, id: 'KP_MINUS', label: 'Num -' },
  { code: 223, id: 'KP_PLUS', label: 'Num +' },
  { code: 224, id: 'KP_ENTER', label: 'Num Intro' },
  ...Array.from({ length: 9 }, (_, i) => ({ code: 225 + i, id: `KP_${i + 1}`, label: `Num ${i + 1}` })),
  { code: 234, id: 'KP_0', label: 'Num 0' },
  { code: 235, id: 'KP_DOT', label: 'Num .' },
];

export const FUNCTION_KEYS = [
  ...Array.from({ length: 12 }, (_, i) => ({ code: 194 + i, id: `F${i + 1}`, label: `F${i + 1}` })),
  ...Array.from({ length: 12 }, (_, i) => ({ code: 240 + i, id: `F${i + 13}`, label: `F${i + 13}` })),
];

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
    { name: 'Teclado numérico', keys: NUMPAD },
  ];
}

const MODIFIER_CODES = new Set(MODIFIERS.map((m) => m.code));
export const isModifier = (code) => MODIFIER_CODES.has(code);

/** Etiqueta legible para un código. Devuelve null si el código no es conocido. */
export function labelFor(code, layout = 'es') {
  if (code === NONE) return null;
  if (isMediaCode(code)) return `♪ ${mediaKey(code).name}${mediaKey(code).note ? " *" : ""}`;
  for (const g of keyGroups(layout)) {
    const k = g.keys.find((k) => k.code === code);
    if (k) return k.label;
  }
  // Códigos ASCII válidos que no ofrecemos en los selectores (p. ej. mayúsculas o
  // símbolos con Shift escritos a mano en un JSON). Los mostramos tal cual.
  if (code > 32 && code < 127) return String.fromCharCode(code);
  return null;
}

// Teclas multimedia y de sistema (firmware v2, HID Consumer Control). Estos códigos
// de `cmds` no se usan para teclas normales (son caracteres de control que Keyboard.h
// ignora), así que el firmware los reserva: consumerUsage() en keypad.h los traduce a
// la tecla Consumer Control y la envía con Keyboard.consumerPress().
// `note` explica por qué Windows suele ignorarla (en el menú se marcan con *).
const TONE_NOTE = 'Windows no tiene control propio de graves y agudos: solo funciona si el driver de la tarjeta de sonido lo soporta, y casi nunca es así.';
const BRIGHTNESS_NOTE = 'Solo cambia el brillo de pantallas de portátil, no el de monitores externos.';
export const MEDIA_GROUPS = [
  { name: 'Reproducción', keys: [
    { code: 14, name: 'Reproducir / Pausa' },
    { code: 15, name: 'Detener' },
    { code: 16, name: 'Pista anterior' },
    { code: 17, name: 'Pista siguiente' },
  ] },
  { name: 'Volumen y sonido', keys: [
    { code: 18, name: 'Silenciar' },
    { code: 19, name: 'Subir volumen' },
    { code: 20, name: 'Bajar volumen' },
    { code: 6, name: 'Realce de graves', note: TONE_NOTE },
    { code: 7, name: 'Subir graves', note: TONE_NOTE },
    { code: 11, name: 'Bajar graves', note: TONE_NOTE },
    { code: 12, name: 'Subir agudos', note: TONE_NOTE },
    { code: 13, name: 'Bajar agudos', note: TONE_NOTE },
  ] },
  { name: 'Navegador', keys: [
    { code: 26, name: 'Navegador: Atrás' },
    { code: 27, name: 'Navegador: Adelante' },
    { code: 24, name: 'Navegador: Recargar' },
    { code: 25, name: 'Navegador: Detener' },
    { code: 21, name: 'Navegador: Inicio' },
    { code: 22, name: 'Navegador: Buscar' },
    { code: 23, name: 'Navegador: Favoritos' },
  ] },
  { name: 'Abrir aplicación', keys: [
    { code: 28, name: 'Abrir calculadora' },
    { code: 29, name: 'Abrir correo' },
    { code: 30, name: 'Abrir explorador (Este equipo)' },
    { code: 31, name: 'Abrir reproductor multimedia' },
  ] },
  { name: 'Sistema', keys: [
    { code: 1, name: 'Subir brillo', note: BRIGHTNESS_NOTE },
    { code: 2, name: 'Bajar brillo', note: BRIGHTNESS_NOTE },
    { code: 3, name: 'Suspender' },
    { code: 4, name: 'Botón de encendido' },
    { code: 5, name: 'Reiniciar', note: 'Windows no tiene ninguna acción asociada a esta tecla; puede no hacer nada.' },
  ] },
];

const MEDIA_BY_CODE = new Map(MEDIA_GROUPS.flatMap((g) => g.keys).map((k) => [k.code, k]));

/** Todas las acciones multimedia, con el combo que guardan en el perfil. */
export const MEDIA_PRESETS = [...MEDIA_BY_CODE.values()]
  .sort((a, b) => a.code - b.code)
  .map((k) => ({ ...k, combo: [k.code] }));

export const isMediaCode = (code) => MEDIA_BY_CODE.has(code);
export const mediaKey = (code) => MEDIA_BY_CODE.get(code) ?? null;

// Firmware antiguo: Ctrl+Shift+F1..F12, que el script Media.ahk traducía a la acción.
// Se siguen reconociendo para mostrar bien los perfiles hechos antes.
const LEGACY_MEDIA = Array.from({ length: 12 }, (_, i) => ({ name: MEDIA_BY_CODE.get(14 + i).name, combo: [128, 129, 194 + i] }));

const sameCombo = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).join(',') === [...b].sort((x, y) => x - y).join(',');

/** Si el combo es una acción multimedia devuelve { name, legacy }, si no null. */
export function mediaInfo(combo) {
  if (combo.length === 1 && isMediaCode(combo[0])) return { name: mediaKey(combo[0]).name, legacy: false, note: mediaKey(combo[0]).note ?? null };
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
  Enter: 176, NumpadEnter: 224, Escape: 177, Backspace: 178, Tab: 179, Space: 32,
  CapsLock: 193, Insert: 209, Delete: 212, Home: 210, End: 213, PageUp: 211, PageDown: 214,
  ArrowUp: 218, ArrowDown: 217, ArrowLeft: 216, ArrowRight: 215,
  Backquote: 96, Minus: 45, Equal: 61, BracketLeft: 91, BracketRight: 93, Backslash: 92,
  Semicolon: 59, Quote: 39, Comma: 44, Period: 46, Slash: 47,
};
for (let i = 0; i < 26; i++) EVENT_CODE_MAP[`Key${String.fromCharCode(65 + i)}`] = 97 + i;
for (let i = 0; i < 10; i++) EVENT_CODE_MAP[`Digit${i}`] = 48 + i;
for (let i = 1; i <= 12; i++) EVENT_CODE_MAP[`F${i}`] = 193 + i;
for (let i = 13; i <= 24; i++) EVENT_CODE_MAP[`F${i}`] = 227 + i;
for (let i = 1; i <= 9; i++) EVENT_CODE_MAP[`Numpad${i}`] = 224 + i;
Object.assign(EVENT_CODE_MAP, {
  Numpad0: 234, NumpadDecimal: 235, NumLock: 219, NumpadDivide: 220, NumpadMultiply: 221,
  NumpadSubtract: 222, NumpadAdd: 223, PrintScreen: 206, ScrollLock: 207, Pause: 208, ContextMenu: 237,
});

/** Código Arduino para un KeyboardEvent.code, o null si el firmware no puede enviarla. */
export function codeFromKeyboardEvent(eventCode) {
  return EVENT_CODE_MAP[eventCode] ?? null;
}
