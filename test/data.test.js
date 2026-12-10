import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeTripUpdates } from '../src/gtfsrt.js';
import { buildIndex, parseCsv, readZipEntry } from '../src/gtfs.js';
import { nextDepartures, normalize, resolveStations, splitList } from '../src/filbleu.js';
import { GTFS_FILES, NOW, buildZip, defaultFeed, encodeTripUpdates, gtfsZip } from './helpers.js';

const index = buildIndex(gtfsZip());

test('the GTFS-realtime decoder reads trips, stops and times', () => {
  const feed = decodeTripUpdates(defaultFeed());
  assert.equal(feed.timestamp, NOW);
  assert.equal(feed.tripUpdates.length, 4);
  const [first] = feed.tripUpdates;
  assert.equal(first.trip.tripId, 'trip-t1');
  assert.equal(first.stopTimeUpdates[0].stopId, 'TTR:JJAU-1T');
  assert.equal(first.stopTimeUpdates[0].departure.time, NOW + 120);
  assert.equal(feed.tripUpdates[3].trip.relationship, 3);
});

test('the decoder rejects a truncated message', () => {
  const data = defaultFeed();
  assert.throws(() => decodeTripUpdates(data.subarray(0, data.length - 5)), /Truncated/);
});

test('zip entries are read stored or deflated, and a missing one is undefined', () => {
  for (const deflate of [false, true]) {
    const zip = buildZip({ 'a.txt': 'héllo', 'b.txt': 'world' }, { deflate });
    assert.equal(readZipEntry(zip, 'a.txt'), 'héllo');
    assert.equal(readZipEntry(zip, 'b.txt'), 'world');
    assert.equal(readZipEntry(zip, 'c.txt'), undefined);
  }
  assert.throws(() => readZipEntry(Buffer.from('not a zip at all, really'), 'a'), /Not a zip/);
});

test('the CSV parser handles quotes, commas, CRLF and a BOM', () => {
  const rows = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n1,\r\n');
  assert.deepEqual(rows, [
    { a: 'x, y', b: 'say "hi"' },
    { a: '1', b: '' },
  ]);
});

test('the index maps stops to stations, lines to modes and trips to headsigns', () => {
  assert.equal(index.stations['TTR:AC-JJAU'].name, 'Jean Jaurès');
  assert.equal(index.stops['TTR:JJAU-2T'].station, 'TTR:AC-JJAU');
  assert.equal(index.routes['TTR:LINE:T'].mode, 'tram');
  assert.equal(index.routes['TTR:LINE:5'].mode, 'bus');
  assert.deepEqual(index.trips['trip-b1'], ['TTR:LINE:5', 'Centre "Nord"', '1']);
});

test('buildIndex says which file is missing', () => {
  assert.throws(
    () => buildIndex(buildZip({ 'stops.txt': GTFS_FILES['stops.txt'] })),
    /routes.txt is missing/,
  );
});

test('normalize and splitList ignore accents, case and separators', () => {
  assert.equal(normalize('  Jean   JAURÈS '), 'jean jaures');
  assert.deepEqual(splitList('A, B;C\n, '), ['A', 'B', 'C']);
  assert.deepEqual(splitList(undefined), []);
});

test('stops resolve by exact name, partial name or station id; unknown ones are reported', () => {
  const { stations, unknown } = resolveStations(index, [
    'jean jaures',
    'gare',
    'TTR:AC-JJAU',
    'Atlantis',
  ]);
  assert.deepEqual(stations, [
    { id: 'TTR:AC-JJAU', name: 'Jean Jaurès' },
    { id: 'TTR:AC-GATO', name: 'Gare de Tours' },
  ]);
  assert.deepEqual(unknown, ['Atlantis']);
});

test('departures are sorted, skip cancelled trips, skipped stops and past passages', () => {
  const feed = decodeTripUpdates(
    encodeTripUpdates([
      { tripId: 'trip-t2', stops: [{ stopId: 'TTR:JJAU-1T', time: NOW + 900 }] },
      { tripId: 'trip-t1', stops: [{ stopId: 'TTR:JJAU-1T', time: NOW + 120 }] },
      { tripId: 'trip-b1', stops: [{ stopId: 'TTR:JJAU-2T', time: NOW + 300, skipped: true }] },
      { tripId: 'trip-t3', canceled: true, stops: [{ stopId: 'TTR:JJAU-1T', time: NOW + 60 }] },
      { tripId: 'trip-b1', stops: [{ stopId: 'TTR:JJAU-2T', time: NOW - 600 }] },
      { tripId: 'trip-t1', stops: [{ stopId: 'TTR:GATO-1T', time: NOW + 30 }] },
    ]),
  );
  const departures = nextDepartures(feed, index, 'TTR:AC-JJAU', { now: NOW });
  assert.deepEqual(
    departures.map((d) => [d.line, d.destination, d.minutes]),
    [
      ['T', 'Vaucanson', 2],
      ['T', 'Vaucanson', 15],
    ],
  );
  assert.equal(departures[0].tripId, 'trip-t1');
});

test('the lines filter and the limit apply', () => {
  const feed = decodeTripUpdates(defaultFeed());
  const only5 = nextDepartures(feed, index, 'TTR:AC-JJAU', { now: NOW, lines: ['5'] });
  assert.deepEqual(
    only5.map((d) => d.line),
    ['5'],
  );
  assert.equal(nextDepartures(feed, index, 'TTR:AC-JJAU', { now: NOW, limit: 1 }).length, 1);
});
