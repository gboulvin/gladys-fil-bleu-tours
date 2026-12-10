import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/service.js';
import { NEXT_DEPARTURES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { clock, encodeTripUpdates, fakeFetch } from './helpers.js';

const gladys = createFakeGladys();
const widget = WIDGETS[NEXT_DEPARTURES_WIDGET];

async function content(stops, feed) {
  const config = normalizeConfig({ stops });
  const dataDir = await mkdtemp(path.join(tmpdir(), 'filbleu-'));
  const service = createService({ fetchFn: fakeFetch(feed ? { feed } : {}), dataDir, clock });
  await service.configure(config);
  return { service, config, result: await widget.get(gladys, { config, service, settings: {} }) };
}

test('the widget lists the departures with a minutes badge, exactly as sent', async () => {
  const { result } = await content('Jean Jaurès');
  assert.deepEqual(validateWidgetContent(result), []);
  const list = result.components.find((c) => c.type === 'card-list');
  assert.equal(list.items.length, 3);
  assert.equal(list.items[0].title, 'Jean Jaurès · T → Vaucanson');
  assert.deepEqual(list.items[0].badge, { text: '2 min', color: 'danger' });
  assert.equal(list.items[1].badge.color, 'success', '7 min is beyond the warning threshold');
  assert.equal(list.items[2].badge.color, 'success');
});

test('several stops share the 8 rows of the list', async () => {
  const { result } = await content('Jean Jaurès, Gare de Tours');
  assert.deepEqual(validateWidgetContent(result), []);
});

test('the widget has an empty state, with no departure or no stop found', async () => {
  const noDeparture = await content('Jean Jaurès', () => encodeTripUpdates([]));
  assert.deepEqual(validateWidgetContent(noDeparture.result), []);
  assert.equal(noDeparture.result.components[0].type, 'text');

  const noStop = await content('Atlantis');
  assert.deepEqual(validateWidgetContent(noStop.result), []);
  assert.match(noStop.result.components[0].text.en, /No stop found/);
});

test('the refresh button re-reads the feed, an unknown action fails', async () => {
  const { service } = await content('Jean Jaurès');
  const message = await widget.action(gladys, { actionKey: 'refresh', service });
  assert.equal(message.en, 'Departures refreshed.');
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', service }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const nudged = [];
  refreshWidgets({ requestWidgetRefresh: (key) => nudged.push(key) });
  assert.deepEqual(nudged, [NEXT_DEPARTURES_WIDGET]);
});
