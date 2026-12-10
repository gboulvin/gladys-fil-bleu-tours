// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions`, handled here by the same key, registered by
// index.js with `gladys.onSceneAction`. Fields arrive resolved; the handler
// returns the declared scalar outputs. Never fire a scene event as a
// consequence of an action: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { describeDeparture, stop } from './devices/stop.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Look up the next departures of a stop, fresh from the real-time feed, and
  // hand them to the following actions of the scene (e.g. a message "the next
  // bus is in {{...}} min" or a text-to-speech).
  async get_next_departures(gladys, { fields, config, service }) {
    logger.info(`Scene action get_next_departures <- ${fields.device}`);
    const station = service.stations.find(
      (candidate) => stop.deviceExternalId(gladys, candidate) === fields.device,
    );
    if (!station) {
      throw new Error('Unknown stop: pick one of the stops created by the integration');
    }
    const lines = fields.lines === undefined ? config : { ...config, lines: fields.lines };
    const departures = await service.departures(station.id, lines, { force: true });
    const [next, following] = departures;
    return {
      found: departures.length > 0,
      next_minutes: next ? next.minutes : -1,
      next_line: next ? next.line : '',
      next_destination: next ? next.destination : '',
      following_minutes: following ? following.minutes : -1,
      summary: departures.length
        ? departures
            .slice(0, 3)
            .map((d) => `${describeDeparture(d)} ${d.minutes} min`)
            .join(', ')
        : '',
    };
  },
};
