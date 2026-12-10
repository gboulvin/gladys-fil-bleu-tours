// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module provides
// the defaults and normalizes the received object, so the rest of the code
// never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Stops to follow: names (or station ids) separated by commas.
  stops: 'Jean Jaurès',
  // Only these lines (e.g. "T, 5"); empty = every line.
  lines: '',
  // A departure at most this many minutes away fires `departure_imminent`.
  alert_minutes: 5,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const alert = Number(raw.alert_minutes ?? DEFAULT_CONFIG.alert_minutes);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    stops: String(raw.stops ?? DEFAULT_CONFIG.stops),
    lines: String(raw.lines ?? DEFAULT_CONFIG.lines),
    alert_minutes: Number.isFinite(alert) ? alert : DEFAULT_CONFIG.alert_minutes,
  };
}
