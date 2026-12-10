# Fil Bleu Tours

Next tram and bus departures in Tours

Follow the stops of the **Fil Bleu** network (Tours, France) in Gladys: minutes before the next tram or bus, on a dashboard, in your scenes, or read aloud. The data is the public open data of the Syndicat des mobilités de Touraine (GTFS timetable and real-time feed): no account and no API key. The integration works over the internet (cloud) and only for the Fil Bleu network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Fil Bleu Tours** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab of the integration:

- **Stops**: the names of the stops to follow, separated by commas (for example `Jean Jaurès, Gare de Tours`). Accents and case do not matter; an exact name is preferred, otherwise the stop whose name contains the text. One device is created per stop, grouping all its platforms and directions.
- **Lines** (optional): only keep some lines, for example `A, 5`. Empty means every line.
- **Alert threshold**: how many minutes before the arrival the _Departure imminent_ trigger fires (5 by default).

Save, then use **Test the connection**: it lists the stops found and those that match nothing. The timetable (about 9 MB) is downloaded on first start and kept in the integration's data for a day.

## Usage

Each stop is a device with three values, refreshed every minute:

- **Next departure in** and **Following departure in**: minutes (history is kept). With no upcoming departure these keep their last value.
- **Next departure**: text such as `A → Vaucanson (3 min)`, or `No departure`.

## Scenes and dashboards

- **Trigger "Departure imminent"**: fires once per vehicle when it is at most _alert threshold_ minutes from a followed stop. Filters: stop and line. Variables: `station`, `line`, `destination`, `minutes`.
- **Action "Get the next departures"**: reads the departures of a stop (optionally limited to some lines) and returns `found`, `next_minutes`, `next_line`, `next_destination`, `following_minutes` (`-1` when none) and `summary`, for the following actions of the scene, for example a spoken message.
- **Widget "Next departures"**: a dashboard card listing the next vehicles of your stops with a minutes badge (red at 2 min or less, orange up to 5), and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-fil-bleu-tours/issues).
