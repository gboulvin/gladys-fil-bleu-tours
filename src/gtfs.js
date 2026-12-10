// -----------------------------------------------------------------------------
// Static GTFS reader.
//
// The Fil Bleu timetable is published as a GTFS zip (about 9 MB, 165 MB once
// unpacked: `stop_times.txt` alone is 154 MB). We only need the names of the
// stops and lines and the destination of each trip, so we read the three small
// files we want straight from the zip central directory and never inflate the
// rest. Node's zlib is enough: no zip or CSV dependency.
// -----------------------------------------------------------------------------

import { inflateRawSync } from 'node:zlib';

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;

/**
 * Read one file of a zip archive held in memory.
 * @param {Buffer} zip
 * @param {string} name file name inside the archive
 * @returns {string|undefined} the UTF-8 content, undefined when absent
 */
export function readZipEntry(zip, name) {
  let eocd = -1;
  // The end-of-central-directory record sits in the last 64 KB + 22 bytes.
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i -= 1) {
    if (zip.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error('Not a zip archive');
  }
  const count = zip.readUInt16LE(eocd + 10);
  let pos = zip.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n += 1) {
    if (zip.readUInt32LE(pos) !== CENTRAL_SIGNATURE) {
      throw new Error('Corrupted zip central directory');
    }
    const method = zip.readUInt16LE(pos + 10);
    const compressedSize = zip.readUInt32LE(pos + 20);
    const nameLength = zip.readUInt16LE(pos + 28);
    const extraLength = zip.readUInt16LE(pos + 30);
    const commentLength = zip.readUInt16LE(pos + 32);
    const localOffset = zip.readUInt32LE(pos + 42);
    const entryName = zip.toString('utf8', pos + 46, pos + 46 + nameLength);
    if (entryName === name) {
      const dataStart =
        localOffset + 30 + zip.readUInt16LE(localOffset + 26) + zip.readUInt16LE(localOffset + 28);
      const raw = zip.subarray(dataStart, dataStart + compressedSize);
      if (method === 0) return raw.toString('utf8');
      if (method === 8) return inflateRawSync(raw).toString('utf8');
      throw new Error(`Unsupported zip compression method ${method}`);
    }
    pos += 46 + nameLength + extraLength + commentLength;
  }
  return undefined;
}

/**
 * Parse a CSV text (RFC 4180 quoting) into objects keyed by the header row.
 * @param {string} text
 * @returns {Array<Record<string,string>>}
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header = [], ...body] = rows;
  return body.map((values) => Object.fromEntries(header.map((key, i) => [key, values[i] ?? ''])));
}

// GTFS route_type (basic + extended): 0 = tram, 3 = bus, ...
const TRAM_TYPES = new Set(['0', '900']);

/**
 * Build the compact index kept in memory and cached on disk.
 * @param {Buffer} zip the GTFS archive
 */
export function buildIndex(zip) {
  const read = (name) => {
    const text = readZipEntry(zip, name);
    if (text === undefined) throw new Error(`${name} is missing from the GTFS archive`);
    return parseCsv(text);
  };

  const stations = {};
  const stops = {};
  for (const stop of read('stops.txt')) {
    if (stop.location_type === '1') {
      stations[stop.stop_id] = { name: stop.stop_name };
    } else if (stop.location_type === '0' || stop.location_type === '') {
      stops[stop.stop_id] = { name: stop.stop_name, station: stop.parent_station || stop.stop_id };
    }
  }
  // A stop without a parent station is its own station.
  for (const stop of Object.values(stops)) {
    if (!stations[stop.station]) stations[stop.station] = { name: stop.name };
  }

  const routes = {};
  for (const route of read('routes.txt')) {
    routes[route.route_id] = {
      name: route.route_short_name || route.route_long_name,
      color: route.route_color || '',
      mode: TRAM_TYPES.has(route.route_type) ? 'tram' : 'bus',
    };
  }

  // tripId -> [routeId, headsign, directionId]
  const trips = {};
  for (const trip of read('trips.txt')) {
    trips[trip.trip_id] = [trip.route_id, trip.trip_headsign, trip.direction_id];
  }

  return { stations, stops, routes, trips };
}
