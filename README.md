# Fil Bleu Tours

Next tram and bus departures in Tours

_Intégration Fil Bleu Tours pour Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

Shows the next trams and buses of the stops you follow (open data of the Syndicat des mobilités de Touraine, no API key): one device per stop, a `departure_imminent` scene trigger, a `get_next_departures` scene action and a dashboard widget. Cloud, France only.

## Install

From Gladys: **Integrations** → external integrations store → **Fil Bleu Tours** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-fil-bleu-tours · Open in a codespace: https://codespaces.new/gboulvin/gladys-fil-bleu-tours

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-fil-bleu-tours:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
