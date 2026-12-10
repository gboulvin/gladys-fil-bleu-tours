// -----------------------------------------------------------------------------
// Dashboard widget: the next departures of every followed stop. The content is
// declarative (the core renders it with its own theme and translations); the
// manifest `widgets` entry declares its identity, this module its content.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { describeDeparture } from './devices/stop.js';

const logger = createLogger({ name: 'widgets' });

export const NEXT_DEPARTURES_WIDGET = 'next_departures';

const REFRESH_ACTION = 'refresh';

// card-list shows at most 8 rows: spread them over the stops.
const MAX_ROWS = 8;

function badgeColor(departure) {
  if (departure.minutes <= 2) return WIDGET_COLORS.DANGER;
  if (departure.minutes <= 5) return WIDGET_COLORS.WARNING;
  return WIDGET_COLORS.SUCCESS;
}

export const WIDGETS = {
  [NEXT_DEPARTURES_WIDGET]: {
    async get(gladys, { config, service }) {
      logger.debug(`onWidgetGet <- ${NEXT_DEPARTURES_WIDGET}`);
      if (service.stations.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'No stop found: check the stops in the integration settings.',
                fr: "Aucun arrêt trouvé : vérifiez les arrêts dans la configuration de l'intégration.",
                de: 'Keine Haltestelle gefunden: Haltestellen in den Einstellungen prüfen.',
                es: 'Ninguna parada encontrada: revise las paradas en la configuración.',
              },
            },
          ],
        };
      }
      const perStop = Math.max(1, Math.floor(MAX_ROWS / service.stations.length));
      const items = [];
      for (const station of service.stations) {
        const departures = await service.departures(station.id, config, { limit: perStop });
        for (const departure of departures) {
          items.push({
            title: `${station.name} · ${describeDeparture(departure)}`.slice(0, 60),
            date: new Date(departure.time * 1000).toISOString(),
            badge: { text: `${departure.minutes} min`, color: badgeColor(departure) },
          });
        }
      }
      return {
        // The feed moves every ~30 s.
        ttl_seconds: 30,
        components: [
          items.length > 0
            ? { type: 'card-list', display: 'list', items: items.slice(0, MAX_ROWS) }
            : {
                type: 'text',
                text: {
                  en: 'No upcoming departure.',
                  fr: 'Aucun prochain passage.',
                  de: 'Keine nächste Abfahrt.',
                  es: 'Ninguna salida próxima.',
                },
              },
          {
            type: 'button',
            label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: REFRESH_ACTION },
          },
        ],
      };
    },

    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${NEXT_DEPARTURES_WIDGET}.${actionKey}`);
      if (actionKey === REFRESH_ACTION) {
        await service.getFeed({ force: true });
        return {
          en: 'Departures refreshed.',
          fr: 'Passages actualisés.',
          de: 'Abfahrten aktualisiert.',
          es: 'Salidas actualizadas.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull the widgets now (config change, reconnection). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
