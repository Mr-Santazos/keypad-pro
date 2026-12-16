import {
  keyGroups, comboLabel, LAYOUTS, MEDIA_GROUPS, codeFromKeyboardEvent, labelFor, mediaPresetName, mediaInfo, isMediaCode, mediaKey,
} from './keycodes.js';
import {
  PROFILE_SLOTS, MAX_COMBO, NAME_MAX, MOUSE_PROFILE, MOUSE_KEY_LABELS,
  LABEL_MAX, emptyProfile, fromFirmwareJson, toFirmwareJson, validateProfile, isProtected,
} from './profile.js';
import { loadState, saveState, defaultProfile } from './store.js';
import { initSerialPanel } from './serial-panel.js';
import { PCB_SVG } from './pcb.js';
import { initInstallButton } from './install.js';

const pcb = () => {
  const box = document.createElement('div');
  box.className = 'mcu';
  box.innerHTML = PCB_SVG;
  return box;
};

const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
};

const state = loadState();
let selection = { type: 'key', index: 0 };
let stopRecording = null;

const profile = () => state.profiles[state.current];
const isMouse = () => state.current === MOUSE_PROFILE;

function commit({ editor = true } = {}) {
  saveState(state);
  renderDevice();
  renderErrors();
  if (editor) renderEditor();
}

// ---------- utilidades de color ----------
const toHex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const glow = (rgb) => (rgb.some((v) => v > 0) ? `rgb(${rgb.join(',')})` : 'transparent');

// ---------- cabecera ----------
function renderTabs() {
  const nav = $('#profile-tabs');
  nav.replaceChildren(
    ...PROFILE_SLOTS.map((s) =>
      el('button', {
        class: 'tab' + (s.number === state.current ? ' active' : ''),
        'aria-pressed': String(s.number === state.current),
        title: s.label + (isProtected(s.number) ? ' (protegido)' : ''),
        onclick: () => {
          stopRecording?.();
          state.current = s.number;
          selection = { type: 'key', index: 0 };
          saveState(state);
          renderAll();
        },
      }, (state.profiles[s.number].name.trim() || s.label) + (isProtected(s.number) ? ' 🔒' : ''))),
  );
}

function renderLayoutSelect() {
  const sel = $('#layout-select');
  sel.replaceChildren(...Object.entries(LAYOUTS).map(([id, name]) => el('option', { value: id, selected: id === state.layout }, name)));
  sel.onchange = () => {
    state.layout = sel.value;
    commit();
  };
}

function renderProfileBar() {
  const input = $('#profile-name');
  const locked = isProtected(state.current);
  input.value = profile().name;
  input.maxLength = NAME_MAX;
  input.readOnly = locked;
  input.title = locked ? 'Perfil protegido: se puede editar, pero no renombrar, vaciar ni sobrescribir.' : '';
  const reset = $('#btn-reset');
  reset.textContent = locked ? 'Restaurar original' : 'Vaciar perfil';
  $('#btn-import').disabled = locked;
  $('#btn-import').title = locked ? 'No se puede importar sobre un perfil protegido.' : '';
  $('#protected-note').hidden = !locked;
  input.oninput = () => {
    profile().name = input.value;
    commit({ editor: false });
    renderTabs();
  };
}

function renderErrors() {
  const errors = validateProfile(profile());
  $('#profile-errors').textContent = errors.join(' ');
}

// ---------- dispositivo ----------
function keyFace(i) {
  const k = profile().keys[i];
  if (isMouse()) return MOUSE_KEY_LABELS[i] || '—';
  return k.combo.length ? comboLabel(k.combo, state.layout) : '';
}

/** Nombre descriptivo (si lo hay) + combinación, como en la tecla real. */
function keyContent(i) {
  const k = profile().keys[i];
  const combo = keyFace(i);
  if (isMouse() || !k.label) return [el('span', { class: 'key-label' }, combo)];
  return [
    el('span', { class: 'key-name' }, k.label),
    el('span', { class: 'key-combo' }, combo || 'Sin asignar'),
  ];
}

function renderDevice() {
  const p = profile();
  const device = $('#device');
  const select = (type, index) => () => {
    stopRecording?.();
    selection = { type, index };
    renderDevice();
    renderEditor();
  };
  const isSel = (type, index) => selection.type === type && selection.index === index;

  const keys = p.keys.map((k, i) =>
    el('button', {
      class: 'key' + (isSel('key', i) ? ' selected' : '') + (k.combo.length || isMouse() ? '' : ' empty'),
      style: `--led:${glow(k.color)}`,
      'aria-label': `Tecla ${i + 1}: ${[!isMouse() && k.label, keyFace(i) || 'sin asignar'].filter(Boolean).join(', ')}`,
      title: keyFace(i) || '',
      onclick: select('key', i),
    },
    el('span', { class: 'key-num' }, String(i + 1)),
    el('span', { class: 'key-face' }, keyContent(i))));

  const encoder = (i) => {
    const e = p.encoders[i];
    const lbl = (combo, name) => (isMouse() ? '—' : name || (combo.length ? comboLabel(combo, state.layout) : '—'));
    const ring = e.colors.map((c, j) => el('span', { class: `enc-led enc-led-${j}`, style: `--led:${glow(c)}` }));
    return el('button', {
      class: `encoder enc-${i}` + (isSel('encoder', i) ? ' selected' : ''),
      'aria-label': `Encoder ${i + 1}`,
      onclick: select('encoder', i),
    },
    ...ring,
    el('span', { class: 'knob' },
      el('span', { class: 'enc-line' }, el('b', {}, '↺ '), lbl(e.counterclockwise, e.labels.counterclockwise)),
      el('span', { class: 'enc-line' }, el('b', {}, '↻ '), lbl(e.clockwise, e.labels.clockwise)),
      el('span', { class: 'enc-line' }, el('b', {}, '⏺ '), i === 0 ? 'Menú' : lbl(e.press, e.labels.press))));
  };

  device.replaceChildren(
    el('div', { class: 'oled' }, el('span', {}, p.name || ' ')),
    el('img', { class: 'brand', src: 'icons/logo-dss.svg', alt: 'Hormiga by DSS', draggable: 'false' }),
    pcb(),
    el('div', { class: 'keys' }, keys),
    encoder(0),
    encoder(1),
  );
}

// ---------- editor ----------
function comboEditor({ combo, onChange, disabled = false, disabledText = '' }) {
  const wrap = el('div', { class: 'combo-editor' + (disabled ? ' disabled' : '') });
  if (disabled) {
    wrap.append(el('p', { class: 'muted' }, disabledText));
    return wrap;
  }

  const media = mediaInfo(combo);
  const chips = el('div', { class: 'chips' },
    combo.length
      ? combo.map((code, idx) => el('span', { class: 'chip' },
        labelFor(code, state.layout) ?? `#${code}`,
        el('button', {
          class: 'chip-x', title: 'Quitar', 'aria-label': 'Quitar',
          onclick: () => onChange(combo.filter((_, j) => j !== idx)),
        }, '×')))
      : el('span', { class: 'muted' }, 'Sin asignar'));
  // Aviso de las teclas multimedia que Windows suele ignorar, junto a la tecla asignada.
  combo.filter(isMediaCode).forEach((code) => {
    const note = mediaKey(code).note;
    if (note) chips.append(el('span', { class: 'media-note' }, `* ${note}`));
  });
  if (media?.legacy) {
    chips.append(el('span', {
      class: 'badge',
      title: 'Atajo antiguo: solo funciona con el script Media.ahk. Elige la acción en «♪ Multimedia…» para usar la tecla multimedia real.',
    }, `♪ ${media.name} (Media.ahk)`));
  }

  const record = el('button', { class: 'btn primary' }, '⌨ Grabar desde teclado');
  record.onclick = () => {
    if (stopRecording) return stopRecording();
    startRecording(record, onChange);
  };

  const addSelect = el('select', { disabled: combo.length >= MAX_COMBO },
    el('option', { value: '' }, combo.length >= MAX_COMBO ? `Máximo ${MAX_COMBO} teclas` : '+ Añadir tecla…'),
    keyGroups(state.layout).map((g) => el('optgroup', { label: g.name },
      g.keys.map((k) => el('option', { value: k.code, disabled: combo.includes(k.code) }, k.label)))));
  addSelect.onchange = () => {
    const code = Number(addSelect.value);
    if (code) onChange([...combo, code]);
  };

  const mediaSelect = el('select', { title: 'Teclas multimedia y de sistema (necesitan el firmware v2). * = Windows suele ignorarla.' },
    el('option', { value: '' }, '♪ Multimedia…'),
    MEDIA_GROUPS.map((g) => el('optgroup', { label: g.name },
      g.keys.map((k) => el('option', { value: k.code }, k.note ? `${k.name} *` : k.name)))));
  mediaSelect.onchange = () => {
    if (mediaSelect.value !== '') onChange([Number(mediaSelect.value)]);
  };

  const clear = el('button', { class: 'btn', disabled: !combo.length, onclick: () => onChange([]) }, 'Borrar');

  wrap.append(chips, el('div', { class: 'row' }, record, addSelect, mediaSelect, clear));
  return wrap;
}

function startRecording(button, onChange) {
  const pressed = new Set();
  const order = [];
  button.textContent = 'Pulsa la combinación… (clic para cancelar)';
  button.classList.add('recording');

  const down = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const code = codeFromKeyboardEvent(ev.code);
    if (code == null) return;
    pressed.add(ev.code);
    if (!order.includes(code) && order.length < MAX_COMBO) order.push(code);
  };
  const up = (ev) => {
    ev.preventDefault();
    pressed.delete(ev.code);
    if (pressed.size === 0 && order.length) {
      cleanup();
      onChange(order);
    }
  };
  const cleanup = () => {
    window.removeEventListener('keydown', down, true);
    window.removeEventListener('keyup', up, true);
    stopRecording = null;
    button.textContent = '⌨ Grabar desde teclado';
    button.classList.remove('recording');
  };
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  stopRecording = cleanup;
}

function labelField(value, combo, onInput) {
  const input = el('input', {
    type: 'text', value, maxlength: LABEL_MAX, autocomplete: 'off',
    placeholder: mediaPresetName(combo) ?? 'p. ej. Copiar',
  });
  input.oninput = () => {
    onInput(input.value);
    commit({ editor: false });
  };
  return el('label', { class: 'field label-field' }, el('span', {}, 'Nombre (opcional)'), input);
}

function colorField(label, rgb, onChange) {
  const input = el('input', { type: 'color', value: toHex(rgb) });
  input.oninput = () => onChange(fromHex(input.value));
  return el('label', { class: 'field color' }, el('span', {}, label), input);
}

function renderEditor() {
  const p = profile();
  const editor = $('#editor');
  const section = (title, ...body) => el('section', { class: 'ed-section' }, el('h3', {}, title), ...body);

  if (selection.type === 'key') {
    const i = selection.index;
    const k = p.keys[i];
    editor.replaceChildren(
      el('h2', {}, `Tecla ${i + 1}`),
      isMouse()
        ? section('Función', el('p', {}, MOUSE_KEY_LABELS[i] || 'Sin función en modo ratón'),
          el('p', { class: 'muted' }, 'En el perfil Ratón las teclas tienen funciones fijas del firmware. Solo se puede cambiar el color.'))
        : section('Combinación',
          el('p', { class: 'muted' }, 'Hasta 4 teclas que se pulsan a la vez. Algunos atajos (Ctrl+W, Win…) los captura el sistema: añádelos con el selector.'),
          labelField(k.label, k.combo, (v) => { k.label = v; }),
          comboEditor({ combo: k.combo, onChange: (c) => { k.combo = c; commit(); } })),
      section('Color del LED',
        colorField('Color', k.color, (c) => { k.color = c; commit({ editor: false }); })),
      section('Copiar',
        el('div', { class: 'row' },
          (() => {
            const copy = el('select', {},
              el('option', { value: '' }, 'Copiar a la tecla…'),
              p.keys.map((_, j) => (j === i ? null : el('option', { value: j }, `Tecla ${j + 1}`))));
            copy.onchange = () => {
              if (copy.value === '') return;
              p.keys[Number(copy.value)] = { combo: [...k.combo], label: k.label, color: [...k.color] };
              commit();
            };
            return copy;
          })(),
          el('button', {
            class: 'btn',
            onclick: () => { p.keys.forEach((o) => { o.color = [...k.color]; }); commit(); },
          }, 'Usar este color en todas'))),
    );
    return;
  }

  const i = selection.index;
  const e = p.encoders[i];
  const set = (field) => (c) => { e[field] = c; commit(); };
  editor.replaceChildren(
    el('h2', {}, `Encoder ${i + 1} (${i === 0 ? 'izquierdo' : 'derecho'})`),
    ...(isMouse()
      ? [el('p', { class: 'muted' }, 'En modo ratón los encoders no envían combinaciones (el derecho ajusta la velocidad). Solo se usan los colores.')]
      : [
        section('Girar a la izquierda ↺',
          labelField(e.labels.counterclockwise, e.counterclockwise, (v) => { e.labels.counterclockwise = v; }),
          comboEditor({ combo: e.counterclockwise, onChange: set('counterclockwise') })),
        section('Girar a la derecha ↻',
          labelField(e.labels.clockwise, e.clockwise, (v) => { e.labels.clockwise = v; }),
          comboEditor({ combo: e.clockwise, onChange: set('clockwise') })),
        section('Pulsar ⏺',
          i === 0 ? null : labelField(e.labels.press, e.press, (v) => { e.labels.press = v; }),
          comboEditor({
          combo: e.press,
          onChange: set('press'),
          disabled: i === 0,
          disabledText: 'Al pulsar el encoder izquierdo se abre el menú del keypad, así que el firmware no envía ninguna combinación.',
        })),
      ]),
    section('LEDs del encoder',
      el('div', { class: 'row wrap' }, e.colors.map((c, j) => colorField(`LED ${j + 1}`, c, (nc) => { e.colors[j] = nc; commit({ editor: false }); }))),
      el('button', {
        class: 'btn',
        onclick: () => { e.colors = e.colors.map(() => [...e.colors[0]]); commit(); },
      }, 'Usar el LED 1 en los 4')),
  );
}

// ---------- importar / exportar ----------
function setupFileActions() {
  const fileInput = $('#file-input');
  $('#btn-import').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    if (isProtected(state.current)) return;
    try {
      const json = JSON.parse(await file.text());
      if (!Array.isArray(json.key) || !Array.isArray(json.encoder)) throw new Error('No parece un perfil del keypad (faltan "key" o "encoder").');
      const imported = fromFirmwareJson(json);
      imported.number = state.current; // se importa en la pestaña abierta
      state.profiles[state.current] = imported;
      renderAll();
      saveState(state);
    } catch (err) {
      alert(`No se pudo importar: ${err.message}`);
    }
  };

  $('#btn-export').onclick = () => {
    const p = profile();
    const blob = new Blob([JSON.stringify(toFirmwareJson(p), null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: p.number === MOUSE_PROFILE ? 'mouse.json' : `profile${p.number}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  $('#btn-reset').onclick = () => {
    if (isProtected(state.current)) {
      if (!confirm(`¿Restaurar "${profile().name}" a la versión original del firmware? Se perderán los cambios hechos aquí.`)) return;
      state.profiles[state.current] = defaultProfile(state.current);
      renderAll();
      saveState(state);
      return;
    }
    if (!confirm(`¿Vaciar "${profile().name}"? Se borran todas sus combinaciones y colores.`)) return;
    state.profiles[state.current] = emptyProfile(state.current, profile().name);
    renderAll();
    saveState(state);
  };
}

function renderAll() {
  renderTabs();
  renderLayoutSelect();
  renderProfileBar();
  renderDevice();
  renderEditor();
  renderErrors();
}

setupFileActions();
renderAll();
initSerialPanel($('#serial-panel'), {
  getProfile: profile,
  getAllProfiles: () => PROFILE_SLOTS.map((s) => state.profiles[s.number]),
});
initInstallButton($('#btn-install'));
