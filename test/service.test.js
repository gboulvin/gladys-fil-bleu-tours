import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createService } from '../src/service.js';
import { ACTIONS } from '../src/actions.js';
import { GTFS_URL, TRIP_UPDATES_URL } from '../src/filbleu.js';
import { normalizeConfig } from '../src/config.js';
import { clock, fakeFetch } from './helpers.js';

const config = normalizeConfig({ stops: 'Jean Jaurès, Atlantis' });
const tmp = () => mkdtemp(path.join(tmpdir(), 'filbleu-'));

test('the timetable is downloaded once, cached in the data directory, then reused', async () => {
  const dataDir = await tmp();
  const fetchFn = fakeFetch();
  const first = createService({ fetchFn, dataDir, clock });
  await first.configure(config);
  assert.equal(fetchFn.calls[GTFS_URL], 1);
  assert.ok(JSON.parse(await readFile(path.join(dataDir, 'gtfs-index.json'), 'utf8')).index);

  // A new process (new service) finds the fresh cache: no download.
  const second = createService({ fetchFn, dataDir, clock });
  await second.configure(config);
  assert.equal(fetchFn.calls[GTFS_URL], 1);
  assert.deepEqual(second.stations, [{ id: 'TTR:AC-JJAU', name: 'Jean Jaurès' }]);
  assert.deepEqual(second.unknown, ['Atlantis']);
});

test('a stale cache is refreshed, and kept when the download fails', async () => {
  const dataDir = await tmp();
  const fetchFn = fakeFetch();
  await createService({ fetchFn, dataDir, clock }).ensureIndex();
  const dayAfter = () => clock() + 25 * 3600 * 1000;

  const refreshed = createService({ fetchFn, dataDir, clock: dayAfter });
  await refreshed.ensureIndex();
  assert.equal(fetchFn.calls[GTFS_URL], 2);

  const offline = async () => new Response('down', { status: 500 });
  const fallback = createService({ fetchFn: offline, dataDir, clock: () => dayAfter() * 2 });
  assert.ok((await fallback.ensureIndex()).stations['TTR:AC-JJAU']);
});

test('without any cache, a failed download is an error', async () => {
  const offline = async () => new Response('down', { status: 500 });
  const service = createService({ fetchFn: offline, dataDir: await tmp(), clock });
  await assert.rejects(service.ensureIndex(), /HTTP 500/);
});

test('an unwritable data directory does not break the integration', async () => {
  const dir = await tmp();
  const file = path.join(dir, 'file');
  await writeFile(file, 'x');
  const service = createService({ fetchFn: fakeFetch(), dataDir: path.join(file, 'sub'), clock });
  assert.ok((await service.ensureIndex()).stations);
});

test('the real-time feed is shared for a few seconds, and a failure is reported', async () => {
  const fetchFn = fakeFetch();
  let now = clock();
  const service = createService({ fetchFn, dataDir: await tmp(), clock: () => now });
  await service.configure(config);
  await service.departures('TTR:AC-JJAU', config);
  await service.departures('TTR:AC-JJAU', config);
  assert.equal(fetchFn.calls[TRIP_UPDATES_URL], 1);
  now += 31_000;
  await service.departures('TTR:AC-JJAU', config);
  assert.equal(fetchFn.calls[TRIP_UPDATES_URL], 2);
  await service.getFeed({ force: true });
  assert.equal(fetchFn.calls[TRIP_UPDATES_URL], 3);

  const broken = createService({
    fetchFn: fakeFetch({ failFeed: true }),
    dataDir: await tmp(),
    clock,
  });
  await assert.rejects(broken.getFeed(), /HTTP 503/);
});

test('the test_connection action reports the stops found and missing, in 4 languages', async () => {
  const service = createService({ fetchFn: fakeFetch(), dataDir: await tmp(), clock });
  const message = await ACTIONS.test_connection(null, { config, service });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /Jean Jaurès/);
    assert.match(message[lang], /Atlantis/);
    assert.match(message[lang], /4/);
  }
});
