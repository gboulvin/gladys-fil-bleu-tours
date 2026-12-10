// -----------------------------------------------------------------------------
// Fil Bleu service: owns the timetable index, the stations the user follows and
// the latest real-time feed. Devices, scene actions and widgets all go through
// it, so the network is hit once whoever asks (a poll, a scene, a dashboard).
//
// Everything that touches the outside world is injected (`fetchFn`,
// `dataDir`, `clock`) so the tests never use the network.
// -----------------------------------------------------------------------------

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';
import { buildIndex } from './gtfs.js';
import {
  GTFS_URL,
  fetchTripUpdates,
  nextDepartures,
  resolveStations,
  splitList,
} from './filbleu.js';

const logger = createLogger({ name: 'filbleu' });

const INDEX_MAX_AGE_MS = 24 * 3600 * 1000; // the timetable changes a few times a year
const FEED_MAX_AGE_MS = 30 * 1000; // the feed itself is refreshed every ~30 s

export function createService({
  fetchFn = fetch,
  dataDir = process.env.DATA_DIR ?? '/data',
  clock = Date.now,
} = {}) {
  const cacheFile = path.join(dataDir, 'gtfs-index.json');
  let index = null;
  let feed = null;
  let feedFetchedAt = 0;

  async function readCache() {
    try {
      return JSON.parse(await readFile(cacheFile, 'utf8'));
    } catch {
      return null;
    }
  }

  async function downloadIndex() {
    const response = await fetchFn(GTFS_URL, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) {
      throw new Error(`Fil Bleu timetable answered HTTP ${response.status}`);
    }
    const built = buildIndex(Buffer.from(await response.arrayBuffer()));
    try {
      // The rootfs is read-only: /data is the only place we may write.
      await mkdir(dataDir, { recursive: true });
      await writeFile(cacheFile, JSON.stringify({ fetchedAt: clock(), index: built }));
    } catch (err) {
      logger.warn(`Could not cache the timetable: ${err.message}`);
    }
    return built;
  }

  const service = {
    /** Stations resolved from the config, `{ id, name }`. */
    stations: [],
    /** Names from the config that match no station. */
    unknown: [],

    /** Load the timetable: memory, then fresh disk cache, then download. */
    async ensureIndex() {
      if (index) return index;
      const cached = await readCache();
      if (cached && clock() - cached.fetchedAt < INDEX_MAX_AGE_MS) {
        index = cached.index;
        return index;
      }
      try {
        index = await downloadIndex();
      } catch (err) {
        if (!cached) throw err;
        logger.warn(`Timetable download failed, using the cached one: ${err.message}`);
        index = cached.index;
      }
      return index;
    },

    /** Resolve the user's stops against the timetable. */
    async configure(config) {
      const loaded = await service.ensureIndex();
      ({ stations: service.stations, unknown: service.unknown } = resolveStations(
        loaded,
        splitList(config.stops),
      ));
      return service.stations;
    },

    /** Real-time feed, shared between callers for a few seconds. */
    async getFeed({ force = false } = {}) {
      if (!force && feed && clock() - feedFetchedAt < FEED_MAX_AGE_MS) return feed;
      feed = await fetchTripUpdates(fetchFn);
      feedFetchedAt = clock();
      return feed;
    },

    /** Next departures of a station, filtered by the configured lines. */
    async departures(stationId, config, { limit = 10, force = false } = {}) {
      const [loaded, current] = await Promise.all([
        service.ensureIndex(),
        service.getFeed({ force }),
      ]);
      return nextDepartures(current, loaded, stationId, {
        lines: splitList(config.lines),
        now: Math.floor(clock() / 1000),
        limit,
      });
    },
  };
  return service;
}
