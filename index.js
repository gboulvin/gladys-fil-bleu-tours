// -----------------------------------------------------------------------------
// Entry point of the Fil Bleu Tours integration.
//
// SDK wiring only: the data lives in src/service.js, the devices in
// src/devices/. Handlers are registered BEFORE connect(). The SDK reads
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR
// from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createService } from './src/service.js';
import { ACTIONS } from './src/actions.js';
import { buildDiscoveredDevices, createNotifier, findStation, stop } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createService();
const notifier = createNotifier();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Resolve the stops of the config and publish one device per station.
// publishDiscoveredDevices is idempotent (upsert by external_id).
async function syncDevices() {
  const stations = await service.configure(config);
  if (service.unknown.length > 0) {
    logger.warn(`Stops not found: ${service.unknown.join(', ')}`);
  }
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, stations));
  refreshWidgets(gladys);
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await syncDevices();
});

// --- Polling: Gladys asks to refresh a device (once a minute) ----------------
gladys.onPoll(async (device) => {
  const station = findStation(gladys, service.stations, device);
  if (!station) {
    logger.debug(`onPoll skipped, unknown device ${device.external_id}`);
    return;
  }
  await stop.onPoll(gladys, { station, service, config, notifier });
});

// --- Manifest actions: buttons in the Configuration screen -------------------
for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () => handler(gladys, { config, service }));
}

// --- Scene actions -----------------------------------------------------------
// Scene TRIGGERS need no handler: the stop device fires them (src/devices/stop.js).
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, service }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, service }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config, service }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await syncDevices();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await syncDevices();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, siehe Protokolle der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Fil Bleu Tours integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
