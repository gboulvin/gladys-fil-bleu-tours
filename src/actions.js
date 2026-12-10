// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen. The resolved message
// (multi-language object) is displayed under the button; a thrown error too.
// -----------------------------------------------------------------------------

export const ACTIONS = {
  // Check the whole chain: timetable, stops typed by the user, real-time feed.
  async test_connection(gladys, { config, service }) {
    const stations = await service.configure(config);
    const feed = await service.getFeed({ force: true });
    const names = stations.map((station) => station.name).join(', ');
    const missing = service.unknown.join(', ');
    return {
      en: `Fil Bleu OK: ${feed.tripUpdates.length} vehicles tracked. Stops: ${names || 'none'}.${missing ? ` Not found: ${missing}.` : ''}`,
      fr: `Fil Bleu OK : ${feed.tripUpdates.length} véhicules suivis. Arrêts : ${names || 'aucun'}.${missing ? ` Introuvables : ${missing}.` : ''}`,
      de: `Fil Bleu OK: ${feed.tripUpdates.length} Fahrzeuge. Haltestellen: ${names || 'keine'}.${missing ? ` Nicht gefunden: ${missing}.` : ''}`,
      es: `Fil Bleu OK: ${feed.tripUpdates.length} vehículos. Paradas: ${names || 'ninguna'}.${missing ? ` No encontradas: ${missing}.` : ''}`,
    };
  },
};
