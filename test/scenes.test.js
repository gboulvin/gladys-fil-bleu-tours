import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/service.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SCENE_TRIGGER_KEYS, buildDiscoveredDevices } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { clock, encodeTripUpdates, fakeFetch } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ stops: 'Jean Jaurès' });
const action = manifest.scene_actions.find((a) => a.key === 'get_next_departures');

async function setup(feed) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'filbleu-'));
  const service = createService({ fetchFn: fakeFetch(feed ? { feed } : {}), dataDir, clock });
  await service.configure(config);
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, service.stations);
  return { service, gladys, device };
}

test('get_next_departures returns every declared output, and only those', async () => {
  const { service, gladys, device } = await setup();
  const outputs = await SCENE_ACTIONS.get_next_departures(gladys, {
    fields: { device: device.external_id },
    config,
    service,
  });
  assert.deepEqual(Object.keys(outputs).sort(), action.outputs.map((o) => o.key).sort());
  assert.equal(outputs.found, true);
  assert.equal(outputs.next_minutes, 2);
  assert.equal(outputs.next_line, 'T');
  assert.equal(outputs.next_destination, 'Vaucanson');
  assert.equal(outputs.following_minutes, 7);
  assert.equal(
    outputs.summary,
    'T → Vaucanson 2 min, 5 → Centre "Nord" 7 min, T → Vaucanson 15 min',
  );
});

test('the lines field of the action overrides the configured lines', async () => {
  const { service, gladys, device } = await setup();
  const outputs = await SCENE_ACTIONS.get_next_departures(gladys, {
    fields: { device: device.external_id, lines: '5' },
    config,
    service,
  });
  assert.equal(outputs.next_line, '5');
  assert.equal(outputs.following_minutes, -1);
});

test('get_next_departures with nothing to come reports found: false', async () => {
  const { service, gladys, device } = await setup(() => encodeTripUpdates([]));
  const outputs = await SCENE_ACTIONS.get_next_departures(gladys, {
    fields: { device: device.external_id },
    config,
    service,
  });
  assert.equal(outputs.found, false);
  assert.equal(outputs.next_minutes, -1);
  assert.equal(outputs.summary, '');
});

test('get_next_departures fails on a device that is not a followed stop', async () => {
  const { service, gladys } = await setup();
  await assert.rejects(
    SCENE_ACTIONS.get_next_departures(gladys, { fields: { device: 'nope' }, config, service }),
    /Unknown stop/,
  );
});

test('the trigger data only carries keys the trigger declares', () => {
  const trigger = manifest.scene_triggers.find((t) => SCENE_TRIGGER_KEYS.includes(t.key));
  assert.ok(trigger);
  const declared = new Set([...trigger.fields, ...trigger.variables].map((f) => f.key));
  for (const key of ['device', 'station', 'line', 'destination', 'minutes']) {
    assert.ok(declared.has(key), `"${key}" must be a field or a variable of the trigger`);
  }
});
