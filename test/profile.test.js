import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  comboToSlots, slotsToCombo, fromFirmwareJson, toFirmwareJson, serializeForDevice,
  emptyProfile, validateProfile,
} from '../src/profile.js';
import { comboLabel, MEDIA_PRESETS } from '../src/keycodes.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../profiles/${f}`, import.meta.url)));

test('códigos multimedia: únicos y sin pisar teclas normales', () => {
  const codes = MEDIA_PRESETS.map((p) => p.code);
  assert.equal(new Set(codes).size, codes.length);
  // 8 Retroceso, 9 Tab y 10 Intro sí son teclas para Keyboard.h; 32+ son caracteres.
  for (const c of codes) assert.ok(c >= 1 && c <= 31 && ![8, 9, 10].includes(c), `código ${c}`);
  assert.equal(codes.length, 28);
});

test('combo <-> slots', () => {
  assert.deepEqual(comboToSlots([128, 99]), { enabled: [true, true, false, false], cmds: [128, 99, 0, 0] });
  assert.deepEqual(slotsToCombo([true, true, false, false], [128, 99, 0, 0]), [128, 99]);
  // habilitado pero con código 0 = no hace nada
  assert.deepEqual(slotsToCombo([true, true, false, false], [0, 0, 0, 0]), []);
});

test('etiquetas legibles', () => {
  assert.equal(comboLabel([128, 99]), 'Ctrl + C');
  assert.equal(comboLabel([176]), 'Intro');
  assert.equal(comboLabel([59], 'es'), 'ñ');
  assert.equal(comboLabel([59], 'us'), ';');
  assert.equal(comboLabel(MEDIA_PRESETS.find((p) => p.code === 19).combo), 'Subir volumen');
  assert.equal(comboLabel([28]), 'Abrir calculadora');
  assert.equal(comboLabel([1]), 'Subir brillo');
  assert.equal(comboLabel([131, 206]), 'Win + Imp Pant');
  assert.equal(comboLabel([240]), 'F13');
  assert.equal(comboLabel([14]), 'Reproducir / Pausa');
  assert.equal(comboLabel([25]), 'Navegador: Detener');
  // atajo antiguo Ctrl+Shift+F6 (Media.ahk) se sigue reconociendo
  assert.equal(comboLabel([128, 129, 199]), 'Subir volumen (Media.ahk)');
  assert.equal(comboLabel([]), 'Sin asignar');
});

for (const f of ['profile0.json', 'mouse.json']) {
  test(`ida y vuelta conserva lo que usa el firmware (${f})`, () => {
    const original = load(f);
    const back = toFirmwareJson(fromFirmwareJson(original));
    original.key.forEach((k, i) => {
      assert.deepEqual(slotsToCombo(back.key[i].cmd_enabled, back.key[i].cmds), slotsToCombo(k.cmd_enabled, k.cmds));
      assert.deepEqual(back.key[i].color, k.color);
    });
    original.encoder.forEach((e, i) => {
      for (const kind of ['switch', 'clockwise', 'counterclockwise']) {
        assert.deepEqual(
          slotsToCombo(back.encoder[i][`${kind}_cmd_enabled`], back.encoder[i][`${kind}_cmds`]),
          slotsToCombo(e[`${kind}_cmd_enabled`], e[`${kind}_cmds`]),
        );
      }
      assert.deepEqual(back.encoder[i].color, e.color);
    });
    assert.equal(back.name, original.name);
    assert.equal(back.number, original.number);
  });
}

test('el JSON enviado tiene todas las claves que lee el firmware', () => {
  const json = toFirmwareJson(emptyProfile(2, 'Test'));
  assert.deepEqual(Object.keys(json), ['number', 'name', 'key', 'encoder']);
  assert.equal(json.key.length, 12);
  assert.equal(json.encoder.length, 2);
  for (const k of ['numCmd', 'pressed', 'press_key', 'switch_cmd_enabled', 'switch_cmds', 'clockwise_cmd_enabled',
    'clockwise_cmds', 'counterclockwise_cmd_enabled', 'counterclockwise_cmds', 'color']) {
    assert.ok(k in json.encoder[0], k);
  }
  const text = serializeForDevice(emptyProfile(2, 'Test'));
  assert.ok(!text.includes('\n'));
  assert.ok(text.length < 8192 / 2, 'cabe con holgura en StaticJsonDocument<8192>');
});

test('validación', () => {
  assert.deepEqual(validateProfile(emptyProfile(0, 'OK')), []);
  assert.equal(validateProfile(emptyProfile(9, 'OK')).length, 1);
  assert.equal(validateProfile(emptyProfile(0, 'x'.repeat(20))).length, 1);
  assert.equal(validateProfile(emptyProfile(0, 'Diseño')).length, 1);
  const p = emptyProfile(0, 'OK');
  p.keys[0].combo = [128, 129, 130, 131, 97];
  assert.equal(validateProfile(p).length, 1);
});

test('captura desde el teclado del PC', async () => {
  const { codeFromKeyboardEvent } = await import('../src/keycodes.js');
  assert.equal(codeFromKeyboardEvent('ControlLeft'), 128);
  assert.equal(codeFromKeyboardEvent('KeyC'), 99);
  assert.equal(codeFromKeyboardEvent('F12'), 205);
  assert.equal(codeFromKeyboardEvent('Semicolon'), 59);
  assert.equal(codeFromKeyboardEvent('IntlBackslash'), null);
});

test('respuestas del keypad', async () => {
  const { classifyLine, estimateMs } = await import('../src/serial.js');
  assert.equal(classifyLine('@\r').type, 'ready');
  assert.deepEqual(classifyLine('Datos guardados en profile3.json'), { type: 'saved', file: 'profile3.json' });
  assert.equal(classifyLine('deserializeJson() failed: IncompleteInput').type, 'error');
  assert.equal(classifyLine('Error al abrir mouse.json para escritura').type, 'error');
  assert.equal(classifyLine('Listo').type, 'log');
  assert.equal(estimateMs('x'.repeat(100)), 1000);
});

test('envío por puerto serie con un keypad simulado', async () => {
  const { KeypadSerial } = await import('../src/serial.js');
  const { serializeForDevice, emptyProfile } = await import('../src/profile.js');
  let push;
  let received = '';
  const port = {
    readable: new ReadableStream({ start: (c) => { push = (t) => c.enqueue(new TextEncoder().encode(t)); } }),
    writable: new WritableStream({
      write: (chunk) => {
        received += new TextDecoder().decode(chunk);
        const n = JSON.parse(received).number;
        setTimeout(() => push(`#\r\nDatos guardados en profile${n}.json\r\n`), 5);
      },
    }),
    open: async () => {},
    close: async () => {},
  };
  const serialApi = new EventTarget();
  serialApi.requestPort = async () => port;
  Object.defineProperty(globalThis.navigator, 'serial', { value: serialApi, configurable: true });

  const k = new KeypadSerial();
  let ready = false;
  k.addEventListener('ready', () => { ready = true; });
  await k.connect();
  push('@\r\n');
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(ready);
  const file = await k.sendProfile(serializeForDevice(emptyProfile(3, 'X')));
  assert.equal(file, 'profile3.json');
  assert.equal(JSON.parse(received).number, 3);
  await k.disconnect();
  assert.equal(k.connected, false);
});

test('el perfil Altium está protegido', async () => {
  globalThis.localStorage = (() => { const m = new Map(); return {
    getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; })();
  const { loadState, saveState } = await import('../src/store.js');
  const { isBlank, emptyProfile } = await import('../src/profile.js');
  const altium = load('profile1.json');

  // Sin nada guardado: los perfiles del firmware, Altium incluido.
  let st = loadState();
  assert.equal(st.profiles[1].name, 'Altium');
  assert.deepEqual(toFirmwareJson(st.profiles[1]).key.map((k) => k.cmds), altium.key.map((k) => k.cmds));

  // Editar se conserva, pero renombrar o vaciar no.
  st.profiles[1].keys[0].combo = [128, 97];
  st.profiles[1].name = 'Otro';
  saveState(st);
  st = loadState();
  assert.deepEqual(st.profiles[1].keys[0].combo, [128, 97]);
  assert.equal(st.profiles[1].name, 'Altium');

  st.profiles[1] = emptyProfile(1, 'Altium');
  saveState(st);
  st = loadState();
  assert.ok(!isBlank(st.profiles[1]));
  assert.equal(st.profiles[1].name, 'Altium');

  // No se puede enviar vacío ni con otro nombre.
  assert.ok(validateProfile(emptyProfile(1, 'Altium')).length > 0);
  const renamed = fromFirmwareJson(altium); renamed.name = 'X';
  assert.ok(validateProfile(renamed).length > 0);
  assert.deepEqual(validateProfile(fromFirmwareJson(altium)), []);
});

test('nombres descriptivos: se exportan pero no se envían al keypad', () => {
  const p = emptyProfile(0, 'X');
  p.keys[0] = { combo: [128, 99], label: 'Copiar', color: [0, 0, 0] };
  p.encoders[1].labels.clockwise = 'Zoom +';
  const exported = toFirmwareJson(p);
  assert.equal(exported.key[0].label, 'Copiar');
  assert.equal(exported.encoder[1].clockwise_label, 'Zoom +');
  assert.ok(!('label' in exported.key[1]), 'sin nombre no se añade el campo');
  const back = fromFirmwareJson(exported);
  assert.equal(back.keys[0].label, 'Copiar');
  assert.equal(back.encoders[1].labels.clockwise, 'Zoom +');
  const sent = serializeForDevice(p);
  assert.ok(!sent.includes('Copiar') && !sent.includes('label'));
  p.keys[0].label = 'x'.repeat(25);
  assert.equal(validateProfile(p).length, 1);
});
