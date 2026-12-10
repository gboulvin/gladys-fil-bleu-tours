// Fixtures shared by the tests: a tiny Fil Bleu network, its GTFS zip and a
// GTFS-realtime feed, encoded by hand. No network, no protobuf library.

import { deflateRawSync } from 'node:zlib';
import { GTFS_URL, TRIP_UPDATES_URL } from '../src/filbleu.js';

export const NOW = 1_800_000_000; // seconds since epoch
export const clock = () => NOW * 1000;

// --- protobuf encoder (varint + length-delimited only) -----------------------
const varint = (n) => {
  const bytes = [];
  let value = BigInt(n);
  if (value < 0n) value += 2n ** 64n;
  do {
    let byte = Number(value & 0x7fn);
    value >>= 7n;
    if (value > 0n) byte |= 0x80;
    bytes.push(byte);
  } while (value > 0n);
  return Buffer.from(bytes);
};
const tag = (field, wire) => varint(field * 8 + wire);
const num = (field, n) => Buffer.concat([tag(field, 0), varint(n)]);
const bytes = (field, payload) => {
  const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
  return Buffer.concat([tag(field, 2), varint(buf.length), buf]);
};

/**
 * @param {Array<{ tripId: string, canceled?: boolean, stops: Array<{ stopId: string, time: number, skipped?: boolean }> }>} trips
 */
export function encodeTripUpdates(trips, timestamp = NOW) {
  const header = bytes(1, Buffer.concat([bytes(1, '2.0'), num(3, timestamp)]));
  const entities = trips.map((trip, i) => {
    const descriptor = Buffer.concat([
      bytes(1, trip.tripId),
      ...(trip.canceled ? [num(4, 3)] : []),
    ]);
    const stopUpdates = trip.stops.map((s) =>
      bytes(
        2,
        Buffer.concat([
          num(1, 1),
          bytes(3, num(2, s.time)),
          bytes(4, s.stopId),
          ...(s.skipped ? [num(5, 1)] : []),
        ]),
      ),
    );
    return bytes(
      2,
      Buffer.concat([
        bytes(1, String(i)),
        bytes(3, Buffer.concat([bytes(1, descriptor), ...stopUpdates])),
      ]),
    );
  });
  return Buffer.concat([header, ...entities]);
}

// --- zip writer --------------------------------------------------------------
export function buildZip(files, { deflate = false } = {}) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, 'utf8');
    const data = deflate ? deflateRawSync(raw) : raw;
    const nameBuf = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(deflate ? 8 : 0, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(deflate ? 8 : 0, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, data);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, eocd]);
}

// --- the fixture network -----------------------------------------------------
export const GTFS_FILES = {
  'stops.txt': [
    'stop_id,stop_code,stop_name,stop_lat,stop_lon,location_type,parent_station',
    '"TTR:AC-JJAU","AC-JJAU","Jean Jaurès","47.38","0.68","1",""',
    '"TTR:JJAU-1T","JJAU-1T","Jean Jaurès","47.38","0.68","0","TTR:AC-JJAU"',
    '"TTR:JJAU-2T","JJAU-2T","Jean Jaurès","47.38","0.68","0","TTR:AC-JJAU"',
    '"TTR:AC-GATO","AC-GATO","Gare de Tours","47.39","0.69","1",""',
    '"TTR:GATO-1T","GATO-1T","Gare de Tours","47.39","0.69","0","TTR:AC-GATO"',
  ].join('\n'),
  'routes.txt': [
    'route_id,route_short_name,route_long_name,route_type,route_color',
    '"TTR:LINE:T","T","Tram","0","164292"',
    '"TTR:LINE:5","5","Bus cinq, centre","3","f0861e"',
  ].join('\n'),
  'trips.txt': [
    'route_id,service_id,trip_id,trip_headsign,direction_id',
    '"TTR:LINE:T","s","trip-t1","Vaucanson","0"',
    '"TTR:LINE:T","s","trip-t2","Vaucanson","0"',
    '"TTR:LINE:5","s","trip-b1","Centre ""Nord""","1"',
    '"TTR:LINE:T","s","trip-t3","Vaucanson","0"',
  ].join('\n'),
};

export const gtfsZip = () => buildZip(GTFS_FILES, { deflate: true });

/** Default real-time feed: 4 trips around Jean Jaurès, relative to NOW. */
export const defaultFeed = () =>
  encodeTripUpdates([
    { tripId: 'trip-t1', stops: [{ stopId: 'TTR:JJAU-1T', time: NOW + 120 }] },
    { tripId: 'trip-b1', stops: [{ stopId: 'TTR:JJAU-2T', time: NOW + 420 }] },
    { tripId: 'trip-t2', stops: [{ stopId: 'TTR:JJAU-1T', time: NOW + 900 }] },
    { tripId: 'trip-t3', canceled: true, stops: [{ stopId: 'TTR:JJAU-1T', time: NOW + 60 }] },
  ]);

/** A fetch that serves the fixtures and counts the calls per URL. */
export function fakeFetch({ feed = defaultFeed, zip = gtfsZip, failFeed = false } = {}) {
  const calls = { [GTFS_URL]: 0, [TRIP_UPDATES_URL]: 0 };
  const fetchFn = async (url) => {
    calls[url] += 1;
    if (url === TRIP_UPDATES_URL && failFeed) return new Response('boom', { status: 503 });
    const body = url === GTFS_URL ? zip() : feed();
    return new Response(body, { status: 200 });
  };
  fetchFn.calls = calls;
  return fetchFn;
}
