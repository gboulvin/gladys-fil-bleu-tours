// -----------------------------------------------------------------------------
// Device registry. The integration has one device type, the STOP (see stop.js);
// the stations come from the configuration, so the devices are built from the
// service's resolved stations rather than from a fixed list.
// -----------------------------------------------------------------------------

import { stop, createNotifier, DEPARTURE_IMMINENT_TRIGGER } from './stop.js';

export { stop, createNotifier, DEPARTURE_IMMINENT_TRIGGER };

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = [...(stop.sceneTriggers ?? [])];

/** Discovery payload for Gladys: one device per followed station. */
export function buildDiscoveredDevices(gladys, stations) {
  return stations.map((station) => stop.buildDevice(gladys, station));
}

/** Station of the service a Gladys device stands for (from its external_id). */
export function findStation(gladys, stations, device) {
  return stations.find((station) => stop.deviceExternalId(gladys, station) === device.external_id);
}
