import {
  CROP_PRICE,
  CULL_PRICE,
  HOME_USE,
  KG_PER_BAG,
  SELL_SHARE,
  TRANSPLANT,
  WORK_YEARS,
  fishBase,
  usd,
} from './prices';
import { ROOM_C } from '../sim/aquarium';
import { GP } from '../sim/lookup';
import { PASTURE_GRAIN } from '../sim/pasture-rules';

export function ledger(res, c, book) {
  const p = book.p,
    S = res.series,
    L = { mode: res.mode, setup: [], unit: [], lost: 0, note: '' };
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const setup = (label, v, years) => {
    if (v > 0.005) L.setup.push([label, v, years]);
  };
  // worth(kind, quantity, shop price): shop value, sale value, or home use first and sales after
  const worth = (kind, q, price) => {
    if (book.value === 'shop') return q * price;
    if (book.value === 'sell') return q * price * SELL_SHARE[kind];
    return q * price * SELL_SHARE[kind];
  };
  // goods that share one appetite are sorted by price, best used at home first
  const valueGoods = goods => {
    const room = {};
    return goods
      .slice()
      .sort((a, b) => b.price - a.price)
      .map(g => {
        if (book.value !== 'home') return [g.label, worth(g.kind, g.q, g.price)];
        room[g.kind] = room[g.kind] ?? HOME_USE[g.kind] * book.people * years;
        const home = Math.min(g.q, room[g.kind]);
        room[g.kind] -= home;
        return [g.label, home * g.price + worth(g.kind, g.q - home, g.price)];
      });
  };
  let n,
    years,
    runAt,
    goodsAt,
    otherAt = () => [],
    hours = 0;
  if (res.mode === 'aquarium') {
    const V = c.volume,
      b = p('build');
    n = S.day.length;
    years = n / 365;
    const fp = sp => fishBase(sp) * book.scale,
      kwh = p('kwh');
    setup('Tank, lid and stand', (40 + V * 1.2) * b, 12);
    setup('Filter', { none: 0, sponge: 25, hob: 40, canister: 160 }[c.filter] * b, 8);
    if (c.temp > ROOM_C) setup('Heater', (25 + V * 0.1) * b, 4);
    setup('Light', (30 + V * 0.4) * b, 6);
    setup('Substrate and decor', (15 + V * 0.4) * b, 12);
    if (c.co2) setup('CO₂ kit', 150 * b, 8);
    if (c.airstone) setup('Air pump and stone', 20 * b, 4);
    if (c.quarantine !== false) setup('Quarantine tank', 60 * b, 12);
    setup('Test kit', 35 * b, 2);
    setup(
      'Fish and invertebrates',
      sum(res.groups, g => g.n0 * fp(g.sp)),
      4,
    );
    setup(
      'Plants',
      sum(res.stands || [], st => st.count * 7 * book.scale),
      5,
    );
    const U = 6 * Math.pow(V / 1000, 2 / 3) * 6;
    const heatW = S.temp.map(T => Math.max(0, T - ROOM_C) * U);
    const pumpW = { none: 0, sponge: 3, hob: 6, canister: 15 }[c.filter] + (c.airstone ? 3 : 0),
      lightW = V * 0.18; // watts lost per °C through glass and surface
    const elec = S.temp.map(
        (T, i) => ((heatW[i] * 24 + pumpW * 24 + lightW * c.light) / 1000) * kwh,
      ),
      cum = a => {
        let t = 0;
        return a.map(v => (t += v));
      };
    const cE = cum(elec),
      cF = cum(S.feed.map(f => (f * p('fishfood')) / 10));
    const day = book.scale / 30,
      media = ({ none: 0, sponge: 5, hob: 25, canister: 30 }[c.filter] * book.scale) / 365,
      change = (V * c.wc) / 100 / 7;
    runAt = i => [
      ['Electricity (heater, filter, light)', cE[i]],
      ['Food', cF[i]],
      ['Water', ((change * (i + 1)) / 1000) * p('water')],
      [
        'Water conditioner',
        (c.tapTreat || 'conditioner') === 'conditioner' ? change * 0.002 * book.scale * (i + 1) : 0,
      ],
      ['CO₂ refills', c.co2 ? 5 * day * (i + 1) : 0],
      ['Test strips', 3 * day * (i + 1)],
      ['Filter media', media * (i + 1)],
    ];
    goodsAt = () => [];
    otherAt = i => [
      [
        'Young traded to the shop',
        sum(
          res.groups.filter(g => g.sp.kind === 'fish'),
          g => Math.max(0, S.pop[g.sp.id][i] - g.n0),
        ) * p('fishyoung'),
      ],
    ];
    L.lost = sum(
      res.groups,
      g => Math.min(g.n0, sum(Object.values(g.deaths), x => x) + (g.eaten || 0)) * fp(g.sp),
    );
    hours = 0.3 + (c.wc > 0 ? 0.2 + (V * c.wc) / 100 / 120 : 0);
    L.unit.push(
      c.temp > ROOM_C
        ? `The heater is ${Math.round(cE[n - 1] > 0 ? (sum(heatW, w => ((w * 24) / 1000) * kwh) / cE[n - 1]) * 100 : 0)}% of the power bill: every degree above the ${ROOM_C} °C room costs about ${usd(((U * 24) / 1000) * kwh * 30.4)} a month.`
        : 'No heater needed at this temperature, which keeps the power bill small.',
    );
    L.note = `Electricity at $${kwh.toFixed(2)}/kWh with the room at ${ROOM_C} °C.`;
  } else if (res.mode === 'garden') {
    const A = c.area,
      bed = c.bed || 'ground',
      w = Math.sqrt(2 * A),
      per = 3 * w + 3.6,
      plants = res.plants,
      b = p('build');
    n = S.week.length;
    years = 1;
    setup(
      {
        ground: 'Digging and edging',
        raised: 'Raised bed frame and soil',
        container: 'Pots and potting mix',
      }[bed],
      A * { ground: 5, raised: 45, container: 30 }[bed] * b,
      { ground: 15, raised: 10, container: 5 }[bed],
    );
    if (c.irrigation === 'drip') setup('Drip line and timer', (25 + A * 4) * b, 6);
    if (c.irrigation === 'sprinkler') setup('Sprinkler and hose', 35 * b, 6);
    const cover = c.cover || 'none';
    if (cover === 'mesh' || cover === 'both') setup('Insect mesh and hoops', (A * 3 + 10) * b, 5);
    if (cover === 'fence' || cover === 'both')
      setup(
        c.wildlife === 'deer' ? 'Deer fence' : 'Rabbit fence',
        per * (c.wildlife === 'deer' ? 14 : 6) * b,
        12,
      );
    setup('Tools and hose', 40 * b, 10);
    setup(
      'Perennial plants',
      sum(
        plants.filter(q => q.sp.tags.includes('perennial')),
        q => q.n0,
      ) * p('perennial'),
      8,
    );
    const seeds = sum(
      plants.filter(q => !q.sp.tags.includes('perennial')),
      q =>
        TRANSPLANT.includes(q.sp.id) ? q.n0 * p('transplant') : p('seed') * (q.succ > 1 ? 2 : 1),
    );
    runAt = i => [
      ['Seeds and transplants', seeds],
      ['Compost', A * { none: 0, some: 1, lots: 2 }[c.compost] * p('compost')],
      ['Mulch', c.mulch ? A * p('mulch') : 0],
      ['Irrigation water', (S.water[i] / 1000) * p('water')],
      ['Pest control', { none: 0, organic: 20, spray: 25 }[c.pest] * book.scale],
      ['Slow-release feed', bed === 'container' ? A * 3 * book.scale : 0],
    ];
    const price = id =>
      CROP_PRICE[id] != null
        ? p('crop.' + id)
        : (GP[id].grp === 'Herbs' ? 25 : GP[id].grp === 'Fruit' ? 6 : 4) * book.scale;
    const picked = {};
    plants.forEach(q => {
      let t = 0;
      picked[q.sp.id] = S.harvest[q.sp.id].map(v => (t += v));
    });
    goodsAt = i =>
      plants
        .filter(q => picked[q.sp.id][i] > 0.01)
        .map(q => ({
          label: i === n - 1 ? `${q.sp.name} (${picked[q.sp.id][i].toFixed(1)} kg)` : q.sp.name,
          kind: q.sp.grp === 'Herbs' ? 'herbs' : q.sp.grp === 'Fruit' ? 'fruit' : 'veg',
          q: picked[q.sp.id][i],
          price: price(q.sp.id),
        }));
    const kg = sum(plants, q => q.Y);
    hours =
      0.3 +
      A * (0.04 + { none: 0, monthly: 0.01, weekly: 0.04 }[c.weeding || 'monthly']) +
      (kg * 0.06) / Math.max(1, n);
    L.kg = kg;
    L.note = 'Perennial plants are counted once, under setup.';
  } else {
    const A = c.area,
      NP = Number(c.paddocks) || 1,
      side = Math.sqrt(A * 10000),
      per =
        4 * side +
        (NP > 1 ? (Math.ceil(Math.sqrt(NP)) - 1) * side : 0) +
        ((c.layout || 'lane') === 'lane' && NP > 1 ? side : 0),
      b = p('build'),
      groups = res.groups,
      m = res.metrics;
    n = S.week.length;
    years = n / 52;
    setup(
      `Fencing (${Math.round(per)} m)`,
      (per * { none: 0, basic: 4, electric: 2.5, proof: 14 }[c.fence] +
        (c.fence === 'electric' ? 300 : 0)) *
        b,
      20,
    );
    setup(
      { shed: 'Open shed', barn: 'Barn and coop' }[c.shelter] || 'Shelter',
      { none: 0, shed: 2500, barn: 12000 }[c.shelter] * b,
      30,
    );
    setup(
      'Water',
      (c.water === 'trough' ? 300 + (c.layout === 'portable' && NP > 1 ? NP * 150 : 0) : 0) * b,
      12,
    );
    const eaters = sum(groups, g => g.n0 * (PASTURE_GRAIN[g.sp.id] || 0));
    if ((c.storage || 'open') === 'bins' && eaters > 0)
      setup('Lidded metal feed bins', Math.ceil((eaters * 30) / 60) * 40 * b, 15);
    groups.forEach(g => setup(g.sp.name, g.n0 * p('buy.' + g.sp.id), null));
    const head = f =>
        sum(
          groups.filter(g => f(g.sp)),
          g => g.n0,
        ),
      grazers = head(s => s.dm >= 1),
      tested =
        (c.vet || 'minimal') === 'targeted' && groups.some(g => g.sp.tags.includes('smallrum')),
      au = sum(groups, g => g.n0 * g.sp.au),
      horses = head(s => s.tags.includes('equine'));
    const done = (id, i) => {
      const g = groups.find(x => x.sp.id === id);
      return g && S.batches[id] ? S.batches[id][i] * g.n0 : 0;
    };
    runAt = i => {
      const y = (i + 1) / 52;
      return [
        [
          `Hay bought${i === n - 1 ? ` (${(S.hay[i] / 1000).toFixed(1)} t)` : ''}`,
          S.hay[i] * p('hay'),
        ],
        [
          `Grain and pellets${i === n - 1 ? ` (${((S.grain[i] - S.pet[i]) / 1000).toFixed(1)} t)` : ''}`,
          (S.grain[i] - S.pet[i]) * p('feed'),
        ],
        ['Dog and cat food', S.pet[i] * p('petfood')],
        ['Mowing and baling your hay', S.hayMade[i] * p('baling')],
        [
          'Worming and vet',
          grazers * p('vet') * y +
            (S.doses[i] || 0) * p('dose') +
            (tested ? p('eggcount') * 6 * y : 0),
        ],
        ['Minerals', grazers * p('minerals') * y],
        [
          'Bedding',
          c.shelter === 'none'
            ? 0
            : (au + head(s => s.tags.includes('poultry')) * 0.04) * p('bedding') * y,
        ],
        ['Farrier', horses * p('farrier') * y],
        [
          'Dog and cat care',
          (head(s => s.id === 'lgd') * p('dogcare') +
            head(s => s.id === 'barncat') * p('catcare')) *
            y,
        ],
        ['Hive care', head(s => s.id === 'hive') * p('hivecare') * y],
        [
          'Rat control',
          (c.rodents === 'traps' ? p('traps') : c.rodents === 'bait' ? p('bait') : 0) * y,
        ],
        ['Fence energiser power', c.fence === 'electric' ? 28 * p('kwh') * 12 * y : 0],
        [
          'New batches of broilers or weaners',
          sum(
            groups,
            g => (S.batches[g.sp.id] ? S.batches[g.sp.id][i] : 0) * g.n0 * p('buy.' + g.sp.id),
          ),
        ],
        ['Butchering', done('broiler', i) * p('birdkill') + done('weaner', i) * p('pigkill')],
      ];
    };
    const egg = i => S.eggsBy[i] || {};
    goodsAt = i => {
      const e = egg(i),
        hen =
          sum(
            Object.keys(e).filter(k => k !== 'quail'),
            k => e[k],
          ) / 12,
        q = (e.quail || 0) / 12,
        tag = (l, v, u) =>
          i === n - 1 ? `${l} (${Math.round(v).toLocaleString('en-US')} ${u})` : l;
      return [
        { label: tag('Eggs', hen, 'dozen'), kind: 'eggs', q: hen, price: p('eggs') },
        { label: tag('Quail eggs', q, 'dozen'), kind: 'quaileggs', q, price: p('quaileggs') },
        { label: tag('Milk', S.milk[i], 'L'), kind: 'milk', q: S.milk[i], price: p('milk') },
        { label: tag('Meat', S.meat[i], 'kg'), kind: 'meat', q: S.meat[i], price: p('meat') },
        {
          label: tag('Wool and fibre', S.wool[i], 'kg'),
          kind: 'wool',
          q: S.wool[i],
          price: p('wool'),
        },
        { label: tag('Honey', S.honey[i], 'kg'), kind: 'honey', q: S.honey[i], price: p('honey') },
      ];
    };
    otherAt = i => [
      [
        'Young stock sold',
        sum(groups, g => (S.sold[g.sp.id] ? S.sold[g.sp.id][i] : 0) * p('young.' + g.sp.id)),
      ],
      ['Spare hay in the barn', (S.hayStore[i] || 0) * p('haysold')],
    ];
    L.lost = sum(groups, g => {
      const k = sum(Object.entries(g.lost), ([w, v]) => (w.startsWith('born into') ? 0 : v)),
        grown = Math.min(k, g.n0 * Math.ceil(years));
      return grown * p('buy.' + g.sp.id) + (k - grown) * p('young.' + g.sp.id);
    });
    const dairy = f => head(f);
    hours =
      0.5 +
      (head(s => s.tags.includes('poultry')) ? 1.2 : 0) +
      (grazers ? 1.2 + grazers * 0.03 : 0) +
      (dairy(s => s.id === 'dairycow') ? 6 + 1.5 * dairy(s => s.id === 'dairycow') : 0) +
      (dairy(s => s.id === 'dairygoat') ? 4 + 0.7 * dairy(s => s.id === 'dairygoat') : 0) +
      horses * 2 +
      head(s => s.tags.includes('rooter')) * 0.5 +
      (m.moves / Math.max(1, n)) * 0.3;
    // break-even feed price for eggs
    const dozens =
      sum(
        Object.keys(egg(n - 1)).filter(k => k !== 'quail'),
        k => egg(n - 1)[k],
      ) / 12;
    if (dozens > 1) {
      const layers = groups.filter(
        g => (g.sp.prod && g.sp.prod.eggs && g.sp.id !== 'quail') || g.sp.id === 'rooster',
      );
      const kg = sum(
        layers,
        g => sum(S.alive[g.sp.id], x => x) * (PASTURE_GRAIN[g.sp.id] || 0) * 7,
      );
      if (kg > 0) {
        L.eggCost = (kg * p('feed')) / dozens;
        L.eggEven = ((dozens * p('eggs')) / kg) * KG_PER_BAG;
        L.unit.push(
          `Your eggs cost ${usd(L.eggCost)} a dozen in feed, against ${usd(p('eggs'))} at the shop. They break even on feed when a 50 lb bag costs less than ${usd(L.eggEven)}.`,
        );
      }
    }
    if (m.totals.milk > 10) {
      const mk = groups.filter(g => g.sp.prod && g.sp.prod.milk),
        share =
          sum(mk, g => g.n0 * g.sp.dm) /
          Math.max(
            1,
            sum(groups, g => g.n0 * g.sp.dm),
          );
      L.milkCost =
        (S.hay[n - 1] * share * p('hay') +
          sum(mk, g => g.n0 * (PASTURE_GRAIN[g.sp.id] || 0) * 7 * n) * p('feed')) /
        m.totals.milk;
      L.unit.push(
        `Milk cost about ${usd(L.milkCost)} a litre in hay and grain, against ${usd(p('milk'))} at the shop.`,
      );
    }
    if (m.totals.meat > 5) {
      const mg = groups.filter(g => g.sp.prod && g.sp.prod.meat);
      const cost =
        sum(
          mg,
          g =>
            sum(S.alive[g.sp.id], x => x) * (PASTURE_GRAIN[g.sp.id] || 0) * 7 * p('feed') +
            ((S.batches[g.sp.id] ? S.batches[g.sp.id][n - 1] : 0) + 1) * g.n0 * p('buy.' + g.sp.id),
        ) +
        done('broiler', n - 1) * p('birdkill') +
        done('weaner', n - 1) * p('pigkill');
      L.meatCost = cost / m.totals.meat;
      L.unit.push(
        `Meat cost ${usd(L.meatCost)} a kg in stock, feed and butchering, against ${usd(p('meat'))} at the shop.`,
      );
    }
  }
  L.months = res.mode === 'aquarium' ? n / 30.4 : n / 4.35;
  L.years = years;
  L.hours = hours;
  const weeksAt = i => (res.mode === 'aquarium' ? (i + 1) / 7 : i + 1);
  const ownAt = i => [
    ['Your labor', book.wage * hours * weeksAt(i)],
    ['Land rent', res.mode === 'pasture' ? (book.rent * c.area * weeksAt(i)) / 52 : 0],
  ];
  const wearYear =
    sum(
      L.setup.filter(r => r[2]),
      r => r[1] / r[2],
    ) +
    (res.mode === 'pasture'
      ? sum(
          res.groups.filter(g => WORK_YEARS[g.sp.id]),
          g =>
            (g.n0 * Math.max(0, p('buy.' + g.sp.id) - (CULL_PRICE[g.sp.id] || 0) * book.scale)) /
            WORK_YEARS[g.sp.id],
        )
      : 0);
  L.wearYear = wearYear;
  const costRows = i => [
      ...runAt(i),
      ...ownAt(i),
      ['Wear, aging stock and replacements', book.wear ? (wearYear * weeksAt(i)) / 52 : 0],
    ],
    incomeRows = i => [...valueGoods(goodsAt(i)), ...otherAt(i)];
  const real = rows => rows.filter(r => r[1] > 0.005),
    tot = rows => sum(rows, r => r[1]);
  L.run = real(costRows(n - 1));
  L.income = real(incomeRows(n - 1));
  if (res.mode === 'garden' && L.income.length > 7) {
    const s = L.income.sort((a, b) => b[1] - a[1]);
    L.income = [...s.slice(0, 6), ['Other crops', tot(s.slice(6))]];
  }
  L.spent = Array.from({ length: n }, (_, i) => tot(costRows(i)));
  L.earned = Array.from({ length: n }, (_, i) => tot(incomeRows(i)));
  L.setupTotal = tot(L.setup);
  L.runTotal = tot(L.run);
  L.incomeTotal = tot(L.income);
  L.net = L.incomeTotal - L.runTotal - L.lost;
  L.payback = L.net > 0 ? L.setupTotal / (L.net / Math.max(years, 0.1)) : null;
  if (res.mode === 'garden' && L.kg > 0.1)
    L.unit.unshift(
      `Your harvest cost ${usd(L.runTotal / L.kg)} a kg to grow this season, and is worth ${usd(L.incomeTotal / L.kg)} a kg to you.`,
    );
  if (res.mode === 'aquarium') {
    const alive = sum(res.groups, g => (g.sp.kind === 'fish' ? g.n : 0));
    L.unit.unshift(
      `About ${usd(L.runTotal / L.months)} a month to run${alive ? `, or ${usd(L.runTotal / L.months / alive)} per fish` : ''}.`,
    );
  }
  return L;
}
