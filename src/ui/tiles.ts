import { PA } from '../sim/lookup';
import { GRASS } from '../sim/pasture-rules';
import { $, el, fmt } from './dom';
import { cur, isAq, isPa, state } from './state';

// tiles
export const statusOf = (v: number, bands: any): any => {
  for (const [lim, cls] of bands) if (v <= lim) return cls;
  return bands[bands.length - 1][1];
};
function spentTile(t: number): any {
  const L: any = state.ledger;
  if (!L || L.spent[t] == null) return document.createTextNode('');
  const e: any = L.earned[t] || 0;
  return tile(
    'Spent so far',
    '$' + fmt(L.spent[t], 0),
    '',
    e > L.spent[t] ? 'good' : null,
    e > 0 ? `produce worth $${fmt(e, 0)}` : '',
  );
}
function tile(l: string, v: string, unit: string, cls?: any, note?: any): any {
  return el(
    'div',
    { class: 'tile' },
    el('div', { class: 'l', text: l }),
    el('div', { class: 'v' }, v, unit ? el('small', { text: unit }) : null),
    cls
      ? el(
        'div',
        { class: 's st-' + cls },
        el('i', { class: 'dot ' + cls }),
        note || ({ good: 'fine', warn: 'watch', serious: 'stressful', critical: 'dangerous' } as Record<string, string>)[cls],
      )
      : null,
  );
}
export function renderTiles(): void {
  const res: any = state.result,
    t: any = state.t,
    box: any = $('#tiles');
  if (!res) {
    box.replaceChildren(el('div', { class: 'empty', text: 'Run the simulation to see readings.' }));
    return;
  }
  if (isPa()) return renderTilesPasture();
  const S: any = res.series;
  box.replaceChildren();
  if (isAq()) {
    const fn: number = S.fnh3[t] * 1000;
    const alive: unknown = Object.values(S.pop).reduce((s, a: any) => s + a[t], 0);
    box.append(
      spentTile(t),
      tile(
        'Ammonia (total)',
        fmt(S.nh3[t], 2),
        'mg/L',
        statusOf(fn, [
          [5, 'good'],
          [20, 'warn'],
          [60, 'serious'],
          [1e9, 'critical'],
        ]),
        `${fmt(fn, 0)} µg/L toxic`,
      ),
      tile(
        'Nitrite',
        fmt(S.no2[t], 2),
        'mg/L',
        statusOf(S.no2[t], [
          [0.2, 'good'],
          [0.5, 'warn'],
          [2, 'serious'],
          [1e9, 'critical'],
        ]),
      ),
      tile(
        'Nitrate',
        fmt(S.no3[t], 0),
        'mg/L',
        statusOf(S.no3[t], [
          [20, 'good'],
          [40, 'warn'],
          [80, 'serious'],
          [1e9, 'critical'],
        ]),
      ),
      tile(
        'Oxygen',
        fmt(S.o2[t], 0),
        '% sat.',
        statusOf(-S.o2[t], [
          [-85, 'good'],
          [-75, 'warn'],
          [-60, 'serious'],
          [0, 'critical'],
        ]),
      ),
      tile(
        'Algae',
        fmt(S.algae[t], 0),
        '/100',
        statusOf(S.algae[t], [
          [20, 'good'],
          [40, 'warn'],
          [70, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'pH',
        fmt(S.ph[t], 2),
        '',
        statusOf(Math.abs(S.ph[t] - cur().ph), [
          [0.3, 'good'],
          [0.6, 'warn'],
          [9, 'serious'],
        ]),
        Math.abs(S.ph[t] - cur().ph) < 0.3 ? 'stable' : 'drifting',
      ),
      tile(
        'Water temperature',
        fmt(S.temp[t], 1),
        '°C',
        Math.abs(S.temp[t] - cur().temp) > 3 ? 'warn' : 'good',
        Math.abs(S.temp[t] - cur().temp) > 3 ? 'off its setting' : 'steady',
      ),
      tile(
        'KH (buffer)',
        fmt(S.kh[t], 1),
        '°dKH',
        S.kh[t] < 1 ? 'critical' : S.kh[t] < 2 ? 'serious' : S.kh[t] < 3 ? 'warn' : 'good',
        S.kh[t] < 1 ? 'buffer gone' : S.kh[t] < 2 ? 'pH can crash' : 'holding pH',
      ),
      tile(
        'Disease',
        fmt(S.disease[t], 0),
        '/100',
        statusOf(S.disease[t], [
          [20, 'good'],
          [40, 'warn'],
          [60, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Ich',
        fmt(S.ich[t], 0),
        '/100',
        statusOf(S.ich[t], [
          [1, 'good'],
          [15, 'warn'],
          [50, 'serious'],
          [101, 'critical'],
        ]),
        S.ich[t] < 1 ? 'none' : 'white spots',
      ),
      tile(
        'Food eaten',
        fmt(S.eaten[t] * 100, 0),
        '%',
        S.eaten[t] < 0.8 ? 'warn' : 'good',
        S.eaten[t] < 0.8 ? 'the rest is rotting' : 'fish clear it',
      ),
      tile('Animals', fmt(alive, 0), 'alive'),
      tile(
        'Plant mass',
        fmt(
          ((Object.values(S.plantB).reduce((s, a: any) => s + a[t], 0) as any) * 100) /
            Math.max(1, Object.keys(S.plantB).length),
          0,
        ),
        '% grown',
      ),
    );
  } else {
    const alive: unknown = Object.values(S.alive).reduce((s, a: any) => s + a[t], 0);
    box.append(
      spentTile(t),
      tile(
        'Soil moisture',
        fmt(S.moisture[t] * 100, 0),
        '% of capacity',
        S.moisture[t] < 0.3 || S.moisture[t] > 1.1
          ? 'serious'
          : S.moisture[t] < 0.4 || S.moisture[t] > 1
            ? 'warn'
            : 'good',
        S.moisture[t] < 0.3
          ? 'drought'
          : S.moisture[t] < 0.4
            ? 'getting dry'
            : S.moisture[t] > 1.1
              ? 'waterlogged'
              : S.moisture[t] > 1
                ? 'saturated'
                : 'fine',
      ),
      tile(
        'Air temperature',
        fmt(S.temp[t], 0),
        '°C',
        S.tmin[t] < 0 ? 'critical' : S.temp[t] > 33 ? 'serious' : 'good',
        S.tmin[t] < 0 ? 'frost' : S.temp[t] > 33 ? 'heatwave' : `low ${fmt(S.tmin[t], 0)} °C`,
      ),
      tile('Rain + irrigation', fmt(S.rain[t], 0), 'mm/week'),
      tile(
        'Soil nitrogen',
        fmt(S.nitrogen[t], 0),
        '/120',
        statusOf(-S.nitrogen[t], [
          [-30, 'good'],
          [-15, 'warn'],
          [0, 'serious'],
        ]),
      ),
      tile(
        'Pollinators',
        fmt(S.pollinators[t], 0),
        '/100',
        statusOf(-S.pollinators[t], [
          [-50, 'good'],
          [-30, 'warn'],
          [0, 'serious'],
        ]),
      ),
      tile(
        'Soil temperature',
        fmt(S.soilT[t], 0),
        '°C',
        S.soilT[t] < 6 ? 'warn' : 'good',
        S.soilT[t] < 6
          ? 'too cold to germinate'
          : S.soilT[t] < 12
            ? 'cool crops only'
            : S.soilT[t] < 16
              ? 'most crops'
              : 'warm enough for squash',
      ),
      tile(
        'Aphids',
        fmt(S.aphids[t], 0),
        '/100',
        statusOf(S.aphids[t], [
          [20, 'good'],
          [40, 'warn'],
          [70, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Caterpillars',
        fmt(S.caterpillars[t], 0),
        '/100',
        statusOf(S.caterpillars[t], [
          [20, 'good'],
          [40, 'warn'],
          [70, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Flea beetles',
        fmt(S.fleabeetles[t], 0),
        '/100',
        statusOf(S.fleabeetles[t], [
          [20, 'good'],
          [40, 'warn'],
          [70, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Slugs',
        fmt(S.slugs[t], 0),
        '/100',
        statusOf(S.slugs[t], [
          [25, 'good'],
          [45, 'warn'],
          [75, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Disease pressure',
        fmt(S.fungal[t], 0),
        '/100',
        statusOf(S.fungal[t], [
          [25, 'good'],
          [45, 'warn'],
          [70, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Weeds',
        fmt(S.weeds[t], 0),
        '/100',
        statusOf(S.weeds[t], [
          [20, 'good'],
          [40, 'warn'],
          [65, 'serious'],
          [101, 'critical'],
        ]),
      ),
      tile(
        'Moisture swing',
        fmt(S.swing[t] * 100, 0),
        '% / week',
        S.swing[t] > 0.15 ? 'serious' : S.swing[t] > 0.09 ? 'warn' : 'good',
        S.swing[t] > 0.09 ? 'blossom-end rot risk' : 'steady',
      ),
      tile('Water used', fmt(S.water[t], 0), 'L irrigation'),
      tile('Plants', fmt(alive, 0), 'alive'),
      tile('Harvest so far', fmt(S.yield[t], 1), 'kg'),
    );
  }
}
function renderTilesPasture(): void {
  const res: any = state.result,
    t: any = state.t,
    box: any = $('#tiles');
  const S: any = res!.series;
  box.replaceChildren();
  box.append(spentTile(t));
  const alive: unknown = Object.values(S.alive).reduce((s, a: any) => s + a[t], 0);
  const gp: any = S.paddocks[t][S.occupied[t]];
  const NP: any = res!.metrics.paddocks;
  box.append(
    tile(
      NP > 1 ? `Grass, paddock ${S.occupied[t] + 1} of ${NP}` : 'Grass',
      fmt(gp, 0),
      'kg DM/ha',
      gp < GRASS.bare ? 'critical' : gp < GRASS.p2 ? 'warn' : gp > GRASS.p3 ? 'warn' : 'good',
      gp < GRASS.bare
        ? 'bare'
        : gp < GRASS.p2
          ? 'phase 1, recovering'
          : gp > GRASS.p3
            ? 'phase 3, stemmy'
            : 'phase 2, fast growth',
    ),
    tile(
      'Farm average grass',
      fmt(S.grass[t], 0),
      'kg DM/ha',
      S.grass[t] < GRASS.p2 ? 'warn' : 'good',
    ),
    tile('Growth today', fmt(S.growth[t], 0), 'kg/ha/day'),
    tile(
      'Larvae where they graze',
      fmt(S.larvae[t], 0),
      '/100',
      statusOf(S.larvae[t], [
        [15, 'good'],
        [35, 'warn'],
        [60, 'serious'],
        [101, 'critical'],
      ]),
    ),
    tile(
      'Air temperature',
      fmt(S.temp[t], 0),
      '°C',
      S.tmin[t] < -5 ? 'serious' : S.temp[t] > 32 ? 'serious' : 'good',
      S.tmin[t] < 0
        ? `frost, low ${fmt(S.tmin[t], 0)} °C`
        : S.temp[t] > 32
          ? 'heat'
          : `low ${fmt(S.tmin[t], 0)} °C`,
    ),
    tile('Rain', fmt(S.rain[t], 0), 'mm/week'),
    tile(
      'Worm burden',
      fmt(S.parasites[t], 0),
      '/100',
      statusOf(S.parasites[t], [
        [20, 'good'],
        [40, 'warn'],
        [70, 'serious'],
        [101, 'critical'],
      ]),
    ),
    tile(
      'Disease',
      fmt(S.disease[t], 0),
      '/100',
      statusOf(S.disease[t], [
        [20, 'good'],
        [40, 'warn'],
        [70, 'serious'],
        [101, 'critical'],
      ]),
    ),
    tile(
      'Rats and mice',
      fmt(S.rodents[t], 0),
      '/100',
      statusOf(S.rodents[t], [
        [20, 'good'],
        [40, 'warn'],
        [65, 'serious'],
        [101, 'critical'],
      ]),
      S.caught[t] > 0
        ? `cats have caught ${S.caught[t]}`
        : S.ratFeed[t] > 1
          ? `${fmt(S.ratFeed[t], 0)} kg of feed lost`
          : '',
    ),
    tile('Animals', fmt(alive, 0), 'alive'),
    tile(
      'Lost to predators',
      fmt(S.losses[t], 0),
      'so far',
      S.losses[t] === 0 ? 'good' : S.losses[t] < 4 ? 'warn' : 'critical',
    ),
    tile(
      'Dewormer works',
      fmt(S.efficacy[t], 0),
      '%',
      S.efficacy[t] < 60 ? 'serious' : S.efficacy[t] < 80 ? 'warn' : 'good',
    ),
    ...[
      ['eggs', 'Eggs', S.eggs[t] / 12, 'dozen so far', 0],
      ['milk', 'Milk', S.milk[t], 'L so far', 0],
      ['wool', 'Wool & fibre', S.wool[t], 'kg so far', 1],
      ['honey', 'Honey', S.honey[t], 'kg so far', 1],
      ['meat', 'Meat', S.meat[t], 'kg so far', 0],
    ]
      .filter(r => res!.metrics.potential[r[0]] > 0)
      .map(([, l, v, u, d]) => tile(l, fmt(v, d), u)),
    tile('Hay bought', fmt(S.hay[t] / 1000, 1), 't so far'),
    tile('Grain bought', fmt(S.grain[t] / 1000, 2), 't so far'),
    ((): any => {
      const ids: string[] = Object.keys(S.bcs || {}).filter(
        id => PA[id].dm > 0 && !PA[id].tags.includes('poultry') && S.alive[id][t] > 0,
      );
      if (!ids.length) return document.createTextNode('');
      const v: number = ids.reduce((a, id) => a + S.bcs[id][t], 0) / ids.length;
      return tile(
        'Body condition',
        fmt(v, 1),
        'of 5',
        v < 2 ? 'serious' : v < 2.5 ? 'warn' : v > 4 ? 'warn' : 'good',
        v < 2 ? 'thin' : v < 2.5 ? 'lean' : v > 4 ? 'too fat' : 'in good order',
      );
    })(),
    tile(
      'Grass actually eaten',
      fmt(S.util[t] * 100, 0),
      '% of grazed',
      S.util[t] < 0.5 ? 'warn' : 'good',
      'the rest is trampled and fouled',
    ),
    tile(
      'Mob moves',
      fmt(S.moves[t], 0),
      'so far',
      null,
      NP > 1 ? 'each is a gate to open and a fence to check' : 'set stocked',
    ),
  );
}
