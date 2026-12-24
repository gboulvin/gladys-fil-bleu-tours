# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-10

### Added

- First version of the Fil Bleu Tours integration, created from the Gladys JavaScript template.
- One device per followed Fil Bleu stop (minutes to the next two departures, text of the next one), fed by the open data GTFS timetable and GTFS-realtime feed.
- `departure_imminent` scene trigger, `get_next_departures` scene action, `next_departures` dashboard widget and a "Test the connection" button.
- Manifest texts and user documentation in English, French, German and Spanish; cloud transport, France only (`countries: ["FR"]`).

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The template demo devices, weather provider, scene trigger, action and widget.

[Unreleased]: https://github.com/gboulvin/gladys-fil-bleu-tours/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-fil-bleu-tours/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-fil-bleu-tours/releases/tag/v1.1.0
