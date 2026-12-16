// Modelo de perfil del Keypad Pro y conversión desde/hacia el JSON del firmware.
//
// En la interfaz cada acción es un "combo": una lista de hasta 4 códigos de tecla
// que se pulsan a la vez (p. ej. [128, 99] = Ctrl + C). En el JSON del firmware ese
// combo se guarda como dos arrays de 4 posiciones: `*_cmd_enabled` y `*_cmds`.

export const NUM_KEYS = 12;
export const NUM_ENCODERS = 2;
export const MAX_COMBO = 4;
export const NAME_MAX = 19; // char name[20] en el firmware, incluido el '\0'
export const LABEL_MAX = 24; // nombre descriptivo de una tecla o acción (solo lo usa la web)
const emptyLabels = () => ({ press: '', clockwise: '', counterclockwise: '' });
export const PROFILE_SLOTS = [
  { number: 0, label: 'Perfil 1' },
  { number: 1, label: 'Perfil 2' },
  { number: 2, label: 'Perfil 3' },
  { number: 3, label: 'Perfil 4' },
  { number: 4, label: 'Perfil 5' },
  { number: 5, label: 'Ratón' },
];

/** Combo de la interfaz -> { enabled[4], cmds[4] } del firmware. */
export function comboToSlots(combo) {
  const codes = combo.filter((c) => c > 0).slice(0, MAX_COMBO);
  const enabled = [false, false, false, false];
  const cmds = [0, 0, 0, 0];
  codes.forEach((c, i) => {
    enabled[i] = true;
    cmds[i] = c;
  });
  return { enabled, cmds };
}

/** { enabled[4], cmds[4] } del firmware -> combo de la interfaz. */
export function slotsToCombo(enabled = [], cmds = []) {
  const combo = [];
  for (let i = 0; i < MAX_COMBO; i++) {
    // El firmware solo pulsa una posición si está habilitada; un 0 no hace nada.
    if (enabled[i] && cmds[i] > 0) combo.push(cmds[i]);
  }
  return combo;
}

const black = () => [0, 0, 0];

export function emptyProfile(number = 0, name = 'Nuevo') {
  return {
    number,
    name,
    keys: Array.from({ length: NUM_KEYS }, () => ({ combo: [], label: '', color: black() })),
    encoders: Array.from({ length: NUM_ENCODERS }, () => ({
      press: [],
      clockwise: [],
      counterclockwise: [],
      labels: emptyLabels(),
      colors: [black(), black(), black(), black()],
    })),
  };
}

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0)));
const text = (v) => (typeof v === 'string' ? v : '');
const rgb = (c) => [0, 1, 2].map((i) => clampByte(Array.isArray(c) ? c[i] : 0));

/** JSON del firmware (profileN.json) -> modelo de la interfaz. Tolera campos ausentes. */
export function fromFirmwareJson(json) {
  const p = emptyProfile(Number(json.number) || 0, String(json.name ?? 'Sin nombre'));
  (json.key ?? []).slice(0, NUM_KEYS).forEach((k, i) => {
    p.keys[i] = { combo: slotsToCombo(k.cmd_enabled, k.cmds), label: text(k.label), color: rgb(k.color) };
  });
  (json.encoder ?? []).slice(0, NUM_ENCODERS).forEach((e, i) => {
    p.encoders[i] = {
      press: slotsToCombo(e.switch_cmd_enabled, e.switch_cmds),
      clockwise: slotsToCombo(e.clockwise_cmd_enabled, e.clockwise_cmds),
      counterclockwise: slotsToCombo(e.counterclockwise_cmd_enabled, e.counterclockwise_cmds),
      labels: { press: text(e.switch_label), clockwise: text(e.clockwise_label), counterclockwise: text(e.counterclockwise_label) },
      colors: [0, 1, 2, 3].map((j) => rgb(e.color?.[j])),
    };
  });
  return p;
}

/**
 * Modelo de la interfaz -> objeto JSON con la forma exacta que espera el firmware.
 * Con labels: true añade los nombres descriptivos (`label`, `*_label`). El firmware los
 * ignora, así que no se envían al keypad (alargarían el envío), pero sí se guardan en
 * el navegador y al exportar.
 */
export function toFirmwareJson(p, { labels = true } = {}) {
  return {
    number: p.number,
    name: p.name,
    key: p.keys.map((k, i) => {
      const s = comboToSlots(k.combo);
      return {
        comment: i,
        pressed: false,
        cmd_enabled: s.enabled,
        cmds: s.cmds,
        press_key: false,
        color: rgb(k.color),
        ...(labels && k.label ? { label: k.label } : {}),
      };
    }),
    encoder: p.encoders.map((e, i) => {
      const sw = comboToSlots(e.press);
      const cw = comboToSlots(e.clockwise);
      const ccw = comboToSlots(e.counterclockwise);
      return {
        comment: i,
        numCmd: [false, false, false], // el firmware lo lee pero no lo usa
        pressed: false,
        press_key: false,
        switch_cmd_enabled: sw.enabled,
        switch_cmds: sw.cmds,
        clockwise_cmd_enabled: cw.enabled,
        clockwise_cmds: cw.cmds,
        counterclockwise_cmd_enabled: ccw.enabled,
        counterclockwise_cmds: ccw.cmds,
        color: e.colors.map(rgb),
        ...(labels && e.labels.press ? { switch_label: e.labels.press } : {}),
        ...(labels && e.labels.clockwise ? { clockwise_label: e.labels.clockwise } : {}),
        ...(labels && e.labels.counterclockwise ? { counterclockwise_label: e.labels.counterclockwise } : {}),
      };
    }),
  };
}

/** Texto que se envía por el puerto serie: JSON compacto, sin saltos de línea. */
export function serializeForDevice(p) {
  return JSON.stringify(toFirmwareJson(p, { labels: false }));
}

/** Devuelve una lista de problemas (vacía si el perfil se puede enviar). */
export function validateProfile(p) {
  const errors = [];
  if (!PROFILE_SLOTS.some((s) => s.number === p.number)) errors.push(`Número de perfil no válido: ${p.number}`);
  if (!p.name || !p.name.trim()) errors.push('El perfil necesita un nombre.');
  if (isProtected(p.number) && p.name !== PROTECTED_PROFILES[p.number]) errors.push(`Este perfil debe llamarse "${PROTECTED_PROFILES[p.number]}".`);
  if (isProtected(p.number) && isBlank(p)) errors.push('Este perfil está protegido y no se puede enviar vacío.');
  if (p.name && p.name.length > NAME_MAX) errors.push(`El nombre admite como máximo ${NAME_MAX} caracteres.`);
  // eslint-disable-next-line no-control-regex
  if (p.name && /[^\x20-\x7E]/.test(p.name)) errors.push('El nombre solo puede llevar caracteres sin tildes ni ñ (el firmware guarda el nombre en 20 bytes y la pantalla usa una fuente ASCII).');
  const checkCombo = (combo, where) => {
    if (combo.length > MAX_COMBO) errors.push(`${where}: máximo ${MAX_COMBO} teclas por combinación.`);
    if (combo.some((c) => !Number.isInteger(c) || c < 1 || c > 255)) errors.push(`${where}: código de tecla no válido.`);
  };
  const checkLabel = (label, where) => {
    if (label.length > LABEL_MAX) errors.push(`${where}: el nombre admite como máximo ${LABEL_MAX} caracteres.`);
  };
  p.keys.forEach((k, i) => { checkCombo(k.combo, `Tecla ${i + 1}`); checkLabel(k.label, `Tecla ${i + 1}`); });
  p.encoders.forEach((e, i) => {
    checkCombo(e.press, `Encoder ${i + 1} (pulsar)`);
    checkCombo(e.clockwise, `Encoder ${i + 1} (girar derecha)`);
    checkCombo(e.counterclockwise, `Encoder ${i + 1} (girar izquierda)`);
    for (const v of Object.values(e.labels)) checkLabel(v, `Encoder ${i + 1}`);
  });
  return errors;
}

// En el perfil Ratón el firmware ignora los comandos: cada tecla tiene una función fija
// (keypad.h, mouseMode) y los encoders no envían nada. Solo se usan los colores.
export const MOUSE_PROFILE = 5;
export const MOUSE_KEY_LABELS = [
  'Clic izq.', 'Rueda ↑', 'Clic dcho.',
  'Clic central', 'Rueda ↓', 'Clic central',
  '', 'Mover ↑', '',
  'Mover ←', 'Mover ↓', 'Mover →',
];

// Perfiles que no se pueden vaciar, sobrescribir al importar ni renombrar.
// Se pueden editar, y siempre se puede volver al original (src/defaults.js).
export const PROTECTED_PROFILES = { 1: 'Altium' };
export const isProtected = (number) => Object.hasOwn(PROTECTED_PROFILES, number);

/** true si el perfil no tiene ninguna combinación asignada. */
export const isBlank = (p) =>
  p.keys.every((k) => !k.combo.length) &&
  p.encoders.every((e) => !e.press.length && !e.clockwise.length && !e.counterclockwise.length);
