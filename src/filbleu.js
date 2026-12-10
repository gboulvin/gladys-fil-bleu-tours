// -----------------------------------------------------------------------------
// Fil Bleu (Tours) data: stop lookup and next departures.
//
// Source: the open data of the Syndicat des mobilités de Touraine, no account
// and no API key: the GTFS timetable (names of stops and lines) and the
// GTFS-realtime `trip-updates` feed (predicted passing times).
// -----------------------------------------------------------------------------

import { decodeTripUpdates } from './gtfsrt.js';

export const TRIP_UPDATES_URL = 'https://data.filbleu.fr/ws-tr/gtfs-rt/opendata/trip-updates';
export const GTFS_URL =
  'https://data.tours-metropole.fr/api/v2/catalog/datasets/horaires-temps-reel-gtfsrt-reseau-filbleu-tmvl/alternative_exports/filbleu_gtfszip';

const SKIPPED = 1; // StopTimeUpdate.ScheduleRelationship
const CANCELED = 3; // TripDescriptor.ScheduleRelationship
// A bus that left less than 30 s ago is still worth showing (clock drift).
const GRACE_SECONDS = 30;

// Lower-case, without accents: "Jean Jaurès" matches "jean jaures".
export function normalize(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a comma- or semicolon-separated config value into trimmed items. */
export function splitList(value) {
  return String(value ?? '')
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Resolve the stops typed by the user to stations of the index. A query is a
 * station id (`TTR:AC-JJAU`) or a name: an exact name wins, otherwise the
 * station whose name contains it (shortest first, then alphabetical).
 * @returns {{ stations: Array<{id: string, name: string}>, unknown: string[] }}
 */
export function resolveStations(index, queries) {
  const entries = Object.entries(index.stations).map(([id, { name }]) => ({
    id,
    name,
    key: normalize(name),
  }));
  const stations = [];
  const unknown = [];
  for (const query of queries) {
    const key = normalize(query);
    let found = index.stations[query] ? { id: query, name: index.stations[query].name } : null;
    if (!found) {
      const exact = entries.filter((entry) => entry.key === key);
      const partial = entries
        .filter((entry) => entry.key.includes(key))
        .sort((a, b) => a.key.length - b.key.length || a.key.localeCompare(b.key));
      found = exact[0] ?? partial[0] ?? null;
    }
    if (!found) {
      unknown.push(query);
    } else if (!stations.some((station) => station.id === found.id)) {
      stations.push({ id: found.id, name: found.name });
    }
  }
  return { stations, unknown };
}

/**
 * Next departures from a station, soonest first.
 * @param {ReturnType<typeof decodeTripUpdates>} feed
 * @param {object} index
 * @param {string} stationId
 * @param {{ lines?: string[], now?: number, limit?: number }} [options]
 *   `now` in seconds since epoch; `lines` are line names (empty = all).
 */
export function nextDepartures(feed, index, stationId, options = {}) {
  const { lines = [], now = Math.floor(Date.now() / 1000), limit = 10 } = options;
  const wanted = new Set(lines.map(normalize));
  const departures = [];
  for (const update of feed.tripUpdates) {
    if (update.trip?.relationship === CANCELED) continue;
    const tripId = update.trip?.tripId;
    const [routeId, headsign] = index.trips[tripId] ?? [update.trip?.routeId, ''];
    const route = index.routes[routeId] ?? { name: '?', color: '', mode: 'bus' };
    if (wanted.size > 0 && !wanted.has(normalize(route.name))) continue;
    for (const stu of update.stopTimeUpdates) {
      if (stu.relationship === SKIPPED || index.stops[stu.stopId]?.station !== stationId) continue;
      const time = stu.departure?.time ?? stu.arrival?.time;
      if (!time || time < now - GRACE_SECONDS) continue;
      departures.push({
        line: route.name,
        color: route.color,
        mode: route.mode,
        destination: headsign || '',
        time,
        minutes: Math.max(0, Math.round((time - now) / 60)),
        stopId: stu.stopId,
        tripId,
      });
    }
  }
  return departures.sort((a, b) => a.time - b.time).slice(0, limit);
}

/** Download and decode the real-time feed. */
export async function fetchTripUpdates(fetchFn = fetch) {
  const response = await fetchFn(TRIP_UPDATES_URL, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) {
    throw new Error(`Fil Bleu real-time feed answered HTTP ${response.status}`);
  }
  return decodeTripUpdates(Buffer.from(await response.arrayBuffer()));
}
