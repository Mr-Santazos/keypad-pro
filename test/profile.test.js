import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  comboToSlots, slotsToCombo, fromFirmwareJson, toFirmwareJson, serializeForDevice,
  emptyProfile, validateProfile,
} from '../src/profile.js';
import { comboLabel, MEDIA_PRESETS } from '../src/keycodes.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../examples/${f}`, import.meta.url)));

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
  assert.equal(comboLabel(MEDIA_PRESETS[5].combo), 'Subir volumen');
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
