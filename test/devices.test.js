import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import {
  DEPARTURE_IMMINENT_TRIGGER,
  buildDiscoveredDevices,
  createNotifier,
  findStation,
  stop,
} from '../src/devices/index.js';
import { FEATURE } from '../src/devices/stop.js';
import { clock, encodeTripUpdates, fakeFetch } from './helpers.js';

const config = normalizeConfig({ stops: 'Jean Jaurès', alert_minutes: 5 });

async function setup(feed) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'filbleu-'));
  const service = createService({ fetchFn: fakeFetch(feed ? { feed } : {}), dataDir, clock });
  await service.configure(config);
  return { service, gladys: createFakeGladys(), station: service.stations[0] };
}

test('one device per station, with a stable id built from the station id', async () => {
  const { service, gladys } = await setup();
  const [device] = buildDiscoveredDevices(gladys, service.stations);
  assert.equal(device.external_id, gladys.externalIds('stop', 'TTR:AC-JJAU').device);
  assert.equal(device.name, 'Fil Bleu - Jean Jaurès');
  assert.equal(device.features.length, 3);
});

test('every feature carries name, min, max, read_only and has_feedback', async () => {
  const { service, gladys } = await setup();
  for (const feature of buildDiscoveredDevices(gladys, service.stations)[0].features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
    }
  }
  // The fake Gladys refuses an incomplete device on publication.
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, service.stations));
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('a device is routed back to its station', async () => {
  const { service, gladys, station } = await setup();
  const [device] = buildDiscoveredDevices(gladys, service.stations);
  assert.equal(findStation(gladys, service.stations, device), station);
  assert.equal(findStation(gladys, service.stations, { external_id: 'nope' }), undefined);
});

test('a poll publishes the minutes and the text of the next departures', async () => {
  const { service, gladys, station } = await setup();
  await stop.onPoll(gladys, { station, service, config, notifier: createNotifier() });
  const id = (key) => gladys.externalIds('stop', station.id).feature(key);
  assert.equal(gladys.fake.lastState(id(FEATURE.NEXT_MINUTES)), 2);
  assert.equal(gladys.fake.lastState(id(FEATURE.FOLLOWING_MINUTES)), 7);
  const text = gladys.fake.states.find(
    (s) => s.device_feature_external_id === id(FEATURE.NEXT_DEPARTURE),
  );
  assert.equal(text.text, 'T → Vaucanson (2 min)');
});

test('a poll with no departure says so and keeps the minutes untouched', async () => {
  const { service, gladys, station } = await setup(() => encodeTripUpdates([]));
  await stop.onPoll(gladys, { station, service, config, notifier: createNotifier() });
  assert.equal(gladys.fake.states.length, 1);
  assert.equal(gladys.fake.states[0].text, 'No departure');
});

test('the notifier announces a trip once, and never on the first poll after a start', () => {
  const notifier = createNotifier();
  const station = 'TTR:AC-JJAU';
  const trip = (tripId, minutes) => ({ tripId, minutes });
  assert.deepEqual(notifier.collect(station, [trip('t1', 2)], 5), [], 'the first poll only seeds');
  assert.deepEqual(notifier.collect(station, [trip('t1', 1)], 5), [], 'already announced');
  const fresh = notifier.collect(station, [trip('t1', 1), trip('b1', 4), trip('t2', 9)], 5);
  assert.deepEqual(
    fresh.map((d) => d.tripId),
    ['b1'],
    'only the new trip within the threshold',
  );
  assert.deepEqual(notifier.collect(station, [trip('b1', 3)], 5), []);
  // A trip that left the list and comes back later is announced again.
  notifier.collect(station, [], 5);
  assert.deepEqual(
    notifier.collect(station, [trip('b1', 3)], 5).map((d) => d.tripId),
    ['b1'],
  );
});

test('a poll fires the event with the data the trigger declares', async () => {
  const { service, gladys, station } = await setup();
  const notifier = createNotifier();
  notifier.collect(station.id, [], 5); // prime
  await stop.onPoll(gladys, { station, service, config, notifier });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'only the departure within 5 min fires');
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, DEPARTURE_IMMINENT_TRIGGER);
  assert.deepEqual(event.data, {
    device: gladys.externalIds('stop', station.id).device,
    station: 'Jean Jaurès',
    line: 'T',
    destination: 'Vaucanson',
    minutes: 2,
  });
});
