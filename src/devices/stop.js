// -----------------------------------------------------------------------------
// Device type: STOP (a Fil Bleu station, all its platforms and directions).
//
// One device per station the user follows. Its external id is built from the
// GTFS station id (`TTR:AC-JJAU`), never from the name: names change, ids do
// not, and Gladys keys the history and the scenes on it.
//
// Read-only sensors refreshed by polling (Gladys polls once a minute), plus a
// scene event when a bus or tram is about to arrive.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'stop';

const logger = createLogger({ name: DEVICE_TYPE });

// Scene trigger key, as declared in the manifest `scene_triggers`. Keys are
// forever: scenes store it, so a published key is never renamed.
export const DEPARTURE_IMMINENT_TRIGGER = 'departure_imminent';

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  NEXT_MINUTES: 'next-minutes',
  FOLLOWING_MINUTES: 'following-minutes',
  NEXT_DEPARTURE: 'next-departure',
};

/** Text shown for a departure: "T → Vaucanson". */
export function describeDeparture(departure) {
  return departure.destination ? `${departure.line} → ${departure.destination}` : departure.line;
}

export const stop = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: [DEPARTURE_IMMINENT_TRIGGER],

  deviceExternalId(gladys, station) {
    return gladys.externalIds(DEVICE_TYPE, station.id).device;
  },

  buildDevice(gladys, station) {
    const ids = gladys.externalIds(DEVICE_TYPE, station.id);
    const minutes = (key, name) => ({
      name,
      external_id: ids.feature(key),
      category: DEVICE_FEATURE_CATEGORIES.DURATION,
      type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
      unit: DEVICE_FEATURE_UNITS.MINUTES,
      min: 0,
      max: 1440,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
    return {
      name: `Fil Bleu - ${station.name}`,
      external_id: ids.device,
      // Gladys polls at most once a minute, which suits a 30 s real-time feed.
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        minutes(FEATURE.NEXT_MINUTES, 'Next departure in'),
        minutes(FEATURE.FOLLOWING_MINUTES, 'Following departure in'),
        {
          name: 'Next departure',
          external_id: ids.feature(FEATURE.NEXT_DEPARTURE),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
        },
      ],
    };
  },

  /**
   * Read the departures and publish them. `notifier` remembers which trips
   * already fired `departure_imminent`.
   */
  async onPoll(gladys, { station, service, config, notifier }) {
    const ids = gladys.externalIds(DEVICE_TYPE, station.id);
    const departures = await service.departures(station.id, config);
    const [next, following] = departures;
    logger.info(`${station.name}: ${departures.length} upcoming departure(s)`);

    // Minutes cannot be "empty": with no departure they keep their last value
    // and the text feature says so.
    const states = [
      {
        device_feature_external_id: ids.feature(FEATURE.NEXT_DEPARTURE),
        text: next ? `${describeDeparture(next)} (${next.minutes} min)` : 'No departure',
      },
    ];
    if (next) {
      states.push({
        device_feature_external_id: ids.feature(FEATURE.NEXT_MINUTES),
        state: next.minutes,
      });
    }
    if (following) {
      states.push({
        device_feature_external_id: ids.feature(FEATURE.FOLLOWING_MINUTES),
        state: following.minutes,
      });
    }
    await gladys.publishStates(states);

    for (const departure of notifier.collect(station.id, departures, config.alert_minutes)) {
      // One event per trip, never one per poll: the core admits 300 events a
      // minute. `data` is flat; `device` is the value a "devices" filter stores.
      await gladys.publishSceneEvent(DEPARTURE_IMMINENT_TRIGGER, {
        device: ids.device,
        station: station.name,
        line: departure.line,
        destination: departure.destination,
        minutes: departure.minutes,
      });
    }
  },
};

/**
 * Remembers the trips already announced. The first poll after a start only
 * seeds the memory, so a restart does not announce the same bus twice.
 */
export function createNotifier() {
  const announced = new Map(); // stationId -> Set<tripId>
  const primed = new Set();
  return {
    collect(stationId, departures, alertMinutes) {
      const known = announced.get(stationId) ?? new Set();
      const due = departures.filter((d) => d.minutes <= alertMinutes);
      const fresh = due.filter((d) => !known.has(d.tripId));
      // Forget the trips that left the list, so a later run of the same trip
      // id (it can come back the next day) is announced again.
      announced.set(stationId, new Set(due.map((d) => d.tripId)));
      if (!primed.has(stationId)) {
        primed.add(stationId);
        return [];
      }
      return fresh;
    },
  };
}
