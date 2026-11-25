import type { AqCond, Climate, Compat, Counts, Finding, GardenCond, PastureCond } from './types';
import { CLIMATES } from '../data/garden';
import { FEED, FILTER } from './aquarium';
import { compatAquarium, compatGarden } from './compat';
import { AQ_A, AQ_P, GP, PA } from './lookup';
import { CAPACITY, PASTURE_GRAIN, ptag } from './pasture-rules';
import { has, plural, rangeGap } from './util';

// FINDINGS (static, pre-run)
export function findingsAquariumStatic(cond: AqCond, stock: Counts, plants: Counts): Finding[] {
  const F: any[] = [];
  const add = (sev: string, text: string, lesson: string): number => F.push({ sev, text, lesson });
  const groups: any = Object.entries(stock)
                            .filter(([id, n]) => n > 0 && AQ_A[id])
                            .map(([id, n]) => ({ sp: AQ_A[id], n }));
  const stands: any = Object.entries(plants)
                            .filter(([id, n]) => n > 0 && AQ_P[id])
                            .map(([id, n]) => ({ sp: AQ_P[id], n }));
  const V: number = cond.volume,
    f: Record<string, number> = FILTER[cond.filter],
    feedF: number = FEED[cond.feed];
  if (!groups.length && !stands.length)
    return [{ sev: 'info', text: 'Add some animals or plants to get a reading.', lesson: '' }];
  const TB: number = groups.reduce((s: number, g: any) => s + g.n * g.sp.bl, 0) * feedF;
  const cap: number = V * f.cap;
  const ratio: number = TB / Math.max(cap, 0.5);
  if (cond.filter === 'none' && groups.some((g: any) => !has(g.sp, 'invert')))
    add(
      'critical',
      'No filter: nowhere for nitrifying bacteria to live and no water movement.',
      'Filter media is bacteria housing. Even a sponge on an air pump transforms a tank.',
    );
  if (ratio > 1.6)
    add(
      'critical',
      `Adult waste load is about ${ratio.toFixed(1)}× what this filter and volume can process.`,
      'Waste scales with body mass, not fish count. A 20 cm goldfish ≈ fifteen tetras.',
    );
  else if (ratio > 1.05)
    add(
      'serious',
      `Adult waste load is about ${ratio.toFixed(1)}× filter capacity. Expect creeping nitrate and stress.`,
      'Rule of thumb: stock for the adults you will have, not the juveniles you buy.',
    );
  else if (groups.length)
    add(
      'good',
      `Adult waste load is ${Math.round(ratio * 100)}% of filter capacity.`,
      'Headroom lets the system absorb a missed water change or a heatwave.',
    );
  if (!cond.cycled && groups.filter((g: any) => !has(g.sp, 'invert')).length)
    add(
      ratio > 0.5 ? 'critical' : 'serious',
      'Uncycled tank stocked on day one. Ammonia then nitrite will spike for weeks.',
      'Either cycle fishless first (dose ammonia until it clears in 24 h) or add a few hardy fish and wait a month between additions.',
    );
  groups.forEach((g: any) => {
    const sp: any = g.sp;
    const dT: number = rangeGap(sp.temp, cond.temp);
    if (dT >= 3)
      add(
        'critical',
        `${sp.name} wants ${sp.temp[0]}–${sp.temp[1]} °C; the tank is ${cond.temp} °C.`,
        has(sp, 'coldwater')
          ? 'Coldwater fish in tropical temperatures burn out fast and need more oxygen than warm water holds.'
          : 'Chronic cold slows immunity; chronic heat starves fish of oxygen.',
      );
    else if (dT > 0)
      add(
        'warn',
        `${sp.name} is a little outside its temperature range (${sp.temp[0]}–${sp.temp[1]} °C).`,
        '',
      );
    const dP: number = rangeGap(sp.ph, cond.ph);
    if (dP >= 0.6)
      add(
        'serious',
        `${sp.name} wants pH ${sp.ph[0]}–${sp.ph[1]}; the tank is ${cond.ph}.`,
        has(sp, 'mbuna')
          ? 'Malawi cichlids come from pH 8 rock lakes.'
          : has(sp, 'hardwater')
            ? 'Livebearers and snails come from hard, alkaline water.'
            : 'Blackwater fish evolved in soft, acidic water and struggle with alkaline minerals.',
      );
    else if (dP > 0) add('warn', `${sp.name} would prefer pH ${sp.ph[0]}–${sp.ph[1]}.`, '');
    const dG: number = rangeGap(sp.gh, cond.gh);
    if (dG >= 5)
      add(
        'warn',
        `${sp.name} wants hardness ${sp.gh[0]}–${sp.gh[1]} °dGH, the tank is ${cond.gh}.`,
        has(sp, 'snail') ? 'Snail shells dissolve in soft water.' : '',
      );
    if (g.n < sp.school)
      add(
        g.n <= sp.school / 3 ? 'serious' : 'warn',
        `${sp.name}: ${g.n} is below the comfortable group size of ${sp.school}.`,
        'Schooling fish feel exposed alone. Stress, then disease, follows.',
      );
    if (has(sp, 'territorial') && g.n > 1)
      add(
        'critical',
        `${g.n} male bettas in one tank will fight to the death.`,
        'One male per tank, or a large, heavily planted sorority of females.',
      );
    if (V < sp.minL)
      add(
        V < sp.minL * 0.5 ? 'critical' : 'serious',
        `${sp.name} needs at least ${sp.minL} L; this tank is ${V} L.`,
        'Minimum volumes reflect adult size, activity and waste, not how big the fish is today.',
      );
    if (has(sp, 'needsalgae') && !cond.cycled)
      add(
        'serious',
        'Otocinclus in a brand-new tank have nothing to graze and often starve.',
        'Add otos to a tank that already has a film of algae.',
      );
    if (has(sp, 'mbuna') && g.n < 6)
      add(
        'serious',
        'Mbuna in small numbers single out and kill the weakest.',
        'Overstock Malawi tanks slightly so aggression is spread thin, and filter accordingly.',
      );
    if (has(sp, 'needsflow') && (cond.filter === 'none' || cond.filter === 'sponge'))
      add(
        'serious',
        `${sp.name} needs strong flow and oxygen; a ${cond.filter === 'none' ? 'filterless tank' : 'sponge filter'} will not do.`,
        'Hillstream fish come from rapids. A canister or powerhead gives them the current they breathe in.',
      );
    if (sp.minL >= 1000)
      add(
        'critical',
        `${sp.name} is a pond fish; no indoor tank on this slider is big enough.`,
        'Koi reach 60 cm and need thousands of litres.',
      );
    if (has(sp, 'surface'))
      add('info', `${sp.name} lives at the surface and jumps; a lid is essential.`, '');
    if (has(sp, 'turnsNipper'))
      add('warn', `${sp.name} is peaceful young and becomes a pest at 10 cm plus.`, '');
  });
  for (let i: number = 0; i < groups.length; i++)
    for (let j: number = i + 1; j < groups.length; j++) {
      const r: Compat = compatAquarium(groups[i].sp.id, groups[j].sp.id);
      if (r.cls === 'b')
        add('serious', `${groups[i].sp.name} + ${groups[j].sp.name}: ${r.why}`, '');
      else if (r.cls === 'w')
        add('warn', `${groups[i].sp.name} + ${groups[j].sp.name}: ${r.why}`, '');
    }
  groups.forEach((g: any) =>
    stands.forEach((st: string) => {
      const r: Compat = compatAquarium(g.sp.id, (st as any).sp.id);
      if (r.cls === 'b') add('warn', `${g.sp.name} + ${(st as any).sp.name}: ${r.why}`, '');
    }),
  );
  const uptake: number = stands.reduce((s: number, st: any) => s + st.n * st.sp.uptake, 0);
  if (groups.length && !stands.length)
    add(
      'warn',
      'No plants. Nothing removes nitrate except water changes.',
      'Fast-growing plants export nitrogen as they grow and starve algae of it.',
    );
  else if (groups.length && uptake < 2)
    add(
      'info',
      'Only slow plants. Good cover, little nutrient uptake.',
      'Add a fast grower (hornwort, vallisneria, frogbit) to pull nitrate.',
    );
  else if (uptake >= 2) add('good', 'Plenty of fast-growing plants to soak up nitrate.', '');
  if (cond.light > 10)
    add(
      'warn',
      `${cond.light} hours of light mostly feeds algae.`,
      'Six to eight hours suits most planted tanks.',
    );
  else if (cond.light < 4 && stands.some((st: string) => (st as any).sp.light !== 'low'))
    add('warn', 'Too little light for the medium and high-light plants.', '');
  stands.forEach((st: number) => {
    if ((st as any).sp.co2 >= 0.5 && !cond.co2)
      add(
        'serious',
        `${(st as any).sp.name} needs injected CO₂ and will melt without it.`,
        'Demanding carpet and stem plants are not low-tech plants.',
      );
    if (rangeGap((st as any).sp.temp, cond.temp) > 2)
      add('warn', `${(st as any).sp.name} is outside its temperature range.`, '');
    if (rangeGap((st as any).sp.gh, cond.gh) > 3)
      add('warn', `${(st as any).sp.name} struggles at this hardness.`, '');
  });
  if (cond.wc === 0 && groups.length)
    add(
      'serious',
      'No water changes. Nitrate and dissolved waste only accumulate.',
      'Even heavily planted tanks need some fresh water to replace minerals.',
    );
  if (cond.feed === 'heavy')
    add(
      'warn',
      'Heavy feeding: more food goes in than the fish can eat, and the rest rots into ammonia and phosphate.',
      'Ammonia comes from food, not from fish as such. Feed what is eaten in two minutes, once a day; skip a day a week.',
    );
  if (groups.some((g: any) => has(g.sp, 'algae') || has(g.sp, 'algaeStrong')))
    add(
      'good',
      'An algae grazer is on the crew.',
      'Grazers polish; they do not fix the light and nutrient balance that grows algae.',
    );
  const kh: number = cond.kh == null ? 4 : cond.kh;
  if (kh <= 2 && cond.wc < 20 && groups.length)
    add(
      'serious',
      `KH ${kh} °dKH with ${cond.wc}% weekly changes: the pH buffer will run out.`,
      'Nitrification turns ammonia into acid and uses up carbonate hardness (KH) as it goes. '
    + 'Water changes put KH back; crushed coral or a buffer adds it for good.',
    );
  else if (kh <= 2 && groups.length)
    add(
      'info',
      `Low KH (${kh} °dKH): the big water changes are what keep the pH from crashing.`,
      '',
    );
  if ((cond.tapTreat || 'conditioner') !== 'conditioner')
    add(
      'critical',
      `Untreated tap water with ${cond.tapTreat}.`,
      'A few drops of conditioner per change neutralise chlorine and chloramine. Without it '
    + 'every water change kills filter bacteria and burns gills.',
    );
  if ((cond.tapNO3 || 0) >= 25)
    add(
      'warn',
      `Tap water carries ${cond.tapNO3} mg/L nitrate.`,
      'Water changes cannot get nitrate below that. Fast plants or RO water mixed in will.',
    );
  if (cond.airstone)
    add('good', 'An air stone keeps oxygen up through warm nights and crowded spells.', '');
  const scn: string = cond.scenario || 'none';
  if (scn !== 'none')
    add(
      'info',
      // eslint-disable-next-line hard/max-len -- one whole message
      `Stress test: ${({ powercut: 'a three-day power cut', rinsed: 'filter media rinsed in tap water', deadfish: 'a dead fish left to rot', holiday: 'two weeks away with an overfeeding neighbour', holidayfast: 'two weeks away with no feeding', heatwave: 'a heatwave' } as Record<string, string>)[scn]} is part of this run.`,
      '',
    );
  if (cond.quarantine === false && groups.some((g: any) => !has(g.sp, 'invert')))
    add(
      'warn',
      'New fish going straight into the display tank.',
      'About a third of shop batches carry ich. A bare quarantine tank for four weeks costs less than losing the tank.',
    );
  return F;
}
export function findingsGardenStatic(cond: GardenCond, stock: Counts): Finding[] {
  const F: any[] = [];
  const add = (sev: string, text: string, lesson: string): number => F.push({ sev, text, lesson });
  const plants: any = Object.entries(stock)
                            .filter(([id, n]) => n > 0 && GP[id])
                            .map(([id, n]) => ({ sp: GP[id], n }));
  if (!plants.length)
    return [{ sev: 'info', text: 'Add some plants to get a reading.', lesson: '' }];
  const cl: Climate = CLIMATES[cond.climate];
  const used: number = plants.reduce((s: number, p: any) => s + p.n * p.sp.area, 0);
  const ratio: number = used / cond.area;
  const scn: string = cond.scenario || 'none';
  if (scn !== 'none')
    add(
      'info',
      // eslint-disable-next-line hard/max-len -- one whole message
      `Planning for a ${({ drought: 'mid-season drought', wet: 'wet summer', heatwave: 'heatwave', latefrost: 'late frost', coldspring: 'cold spring' } as Record<string, string>)[scn]}: the run includes it.`,
      scn === 'drought'
        ? 'Mulch, drip lines and deep-rooted crops ride out a dry spell; lettuce and cucumbers do not.'
        : scn === 'wet'
          ? 'Raised beds, spacing and drip (not sprinklers) matter most in a wet year.'
          : scn === 'heatwave'
            ? 'Shade cloth, tall neighbours and morning watering save cool crops.'
            : scn === 'latefrost'
              ? 'Fleece at night or sow tender crops a fortnight later.'
              : 'Cold springs reward hardy crops and transplants raised under cover.',
    );
  if (scn === 'drought' && cond.irrigation === 'none' && !cond.mulch)
    add('serious', 'A drought is coming and the bed has neither irrigation nor mulch.', '');
  if (scn === 'wet' && cond.irrigation === 'sprinkler')
    add('warn', 'Sprinklers in a wet summer: the leaves never dry.', '');
  if (
    scn === 'heatwave' &&
    plants.some((p: any) => p.sp.tOpt[1] <= 24) &&
    !plants.some((p: any) => p.sp.h >= 1.5)
  )
    add(
      'warn',
      'Cool-season crops with no tall neighbours to shade them through the heatwave.',
      '',
    );
  if (scn === 'latefrost' && plants.some((p: any) => p.sp.frost >= 0))
    add('warn', 'Tender crops out before a late frost.', '');
  if ((cond.cloud || 'sunny') === 'overcast' && plants.some((p: any) => p.sp.sun >= 7))
    add('warn', 'Overcast skies leave the sun-hungry crops short of light.', '');
  if (ratio > 1.6)
    add(
      'critical',
      `Planted ${used.toFixed(1)} m² of plants into ${cond.area} m². They will shade and starve each other.`,
      'Spacing on the seed packet is about light, air and roots, not tidiness.',
    );
  else if (ratio > 1.1)
    add(
      'serious',
      `About ${Math.round(ratio * 100)}% of the bed's capacity is planted.`,
      'Crowding also traps humid air and invites fungal disease.',
    );
  else if (ratio < 0.4)
    add(
      'info',
      'The bed is sparsely planted; bare soil loses water and grows weeds.',
      'Groundcover, mulch or a cover crop fills the gaps.',
    );
  else add('good', `Planting density uses about ${Math.round(ratio * 100)}% of the bed.`, '');
  plants.forEach((p: any) => {
    const sp: any = p.sp;
    if (sp.frost >= 0 && cl.frostFree < 40 && sp.mat > cl.frostFree - 4)
      add(
        'serious',
        `${sp.name} needs ${sp.mat} weeks; this climate offers about ${cl.frostFree} frost-free weeks.`,
        'Start tender crops indoors or choose faster varieties in a short season.',
      );
    const pd: number = rangeGap(sp.ph, cond.ph);
    if (pd >= 1)
      add(
        'serious',
        `${sp.name} wants pH ${sp.ph[0]}–${sp.ph[1]}; the soil is ${cond.ph}.`,
        sp.tags.includes('acidLover')
          ? 'Blueberries cannot take up iron in neutral soil and slowly yellow. Grow them in a pot of ericaceous compost instead.'
          : 'Nutrient availability shifts with pH; far outside its range a plant starves even in rich soil.',
      );
    else if (pd >= 0.4) add('warn', `${sp.name} would prefer pH ${sp.ph[0]}–${sp.ph[1]}.`, '');
    if (sp.sun >= 7 && cond.sun < 6)
      add(
        'warn',
        `${sp.name} wants ${sp.sun} h of sun; this bed gets ${cond.sun}.`,
        'Fruiting crops need full sun; leafy crops forgive shade.',
      );
    if (
      sp.tags.includes('dryLover') &&
      (cond.irrigation === 'sprinkler' || cond.soil === 'clay' || cond.rain >= 30)
    )
      add(
        'serious',
        // eslint-disable-next-line hard/max-len -- one whole message
        `${sp.name} needs sharp drainage; ${cond.soil === 'clay' ? 'clay soil' : cond.irrigation === 'sprinkler' ? 'sprinkler irrigation' : 'this much rain'} will rot it.`,
        'Mediterranean herbs die of wet feet far more often than drought.',
      );
    if (sp.water >= 0.7 && cond.irrigation === 'none' && (cl.name === 'Hot arid' || cond.rain < 12))
      add('serious', `${sp.name} is thirsty and this bed has no irrigation and little rain.`, '');
    if (sp.tOpt[1] <= 24 && cl.peak >= 30)
      add(
        'warn',
        `${sp.name} is a cool-season crop; summers here reach ${cl.peak} °C.`,
        'Sow cool crops for spring and autumn, or give them afternoon shade.',
      );
    if (sp.tags.includes('windPollinated') && p.n < 12)
      add(
        'warn',
        `Only ${p.n} corn plants. Wind pollination needs a block of a dozen or more for full ears.`,
        '',
      );
    if (
      sp.tags.includes('climber') &&
      sp.id !== 'cucumber' &&
      !plants.some((q: any) => q.sp.tags.includes('support'))
    )
      add(
        'warn',
        `${sp.name} has nothing to climb; it will sprawl and mildew.`,
        'Corn and sunflowers can be living trellises.',
      );
    if (sp.tags.includes('invasive'))
      add(
        'serious',
        `${sp.name} spreads by runners and will take over the bed.`,
        'Grow it in a sunken pot.',
      );
    if (sp.tags.includes('allelopathic'))
      add(
        'serious',
        `${sp.name} stunts nearly everything planted beside it.`,
        'Give fennel its own corner; it still feeds beneficial insects from there.',
      );
  });
  for (let i: number = 0; i < plants.length; i++)
    for (let j: number = i + 1; j < plants.length; j++) {
      const r: Compat = compatGarden(plants[i].sp.id, plants[j].sp.id);
      if (r.cls === 'b')
        add('serious', `${plants[i].sp.name} + ${plants[j].sp.name}: ${r.why}`, '');
      else if (r.cls === 'w')
        add('warn', `${plants[i].sp.name} + ${plants[j].sp.name}: ${r.why}`, '');
      else if (r.cls === 'g')
        add('good', `${plants[i].sp.name} + ${plants[j].sp.name}: ${r.why}`, '');
    }
  const heavy: number = plants.reduce((s: number, p: any) => s + Math.max(0, p.sp.n) * p.n * p.sp.area, 0) / cond.area,
    fixers: boolean = plants.some((p: any) => p.sp.n < 0);
  if (heavy > 1.2 && !fixers && cond.compost !== 'lots')
    add(
      'serious',
      'Heavy feeders with no legumes and little compost: nitrogen will run out mid-season.',
      'Nitrogen is the nutrient plants use most and rain leaches fastest.',
    );
  else if (fixers)
    add(
      'info',
      'Beans and peas feed themselves but give neighbours little nitrogen this season.',
      'The soil gains when their roots and stems rot down after harvest.',
    );
  const beeCrops: any = plants.filter((p: any) => p.sp.poll >= 0.5),
    flowers: boolean = plants.some((p: any) => (p.sp.attractPoll || 0) >= 0.5);
  if (beeCrops.length && !flowers && cond.habitat === 'low')
    add(
      'serious',
      `${beeCrops.map((p: any) => p.sp.name).join(', ')} depend on bees, and nothing here attracts them.`,
      'Borage, lavender, clover and sunflowers keep pollinators in the garden all season.',
    );
  else if (beeCrops.length && flowers)
    add('good', 'Bee-dependent crops have flowers nearby to keep pollinators around.', '');
  if (cond.pest === 'spray') {
    add(
      beeCrops.length ? 'critical' : 'serious',
      'Broad-spectrum insecticide kills pollinators and aphid predators along with the aphids.',
      'Aphids rebound in weeks; ladybirds take months. Spraying often makes the next outbreak worse.',
    );
  }
  const aphidProne: boolean = plants.some((p: any) => p.sp.pests.aphid >= 0.7),
    predators: boolean = plants.some((p: any) => (p.sp.attractBen || 0) >= 0.5);
  if (aphidProne && !predators && cond.pest === 'none')
    add(
      'warn',
      'Aphid-prone crops with nothing to feed their predators.',
      'Dill, fennel, marigold and borage feed hoverflies, lacewings and ladybirds.',
    );
  else if (aphidProne && predators)
    add('good', 'Umbels and flowers here will recruit aphid predators.', '');
  if (plants.some((p: any) => p.sp.pests.slug >= 0.7) && cond.mulch && cl.humidity >= 0.55)
    add('warn', 'Mulch plus slug-prone crops in a damp climate: slugs will shelter under it.', '');
  if (cond.irrigation === 'sprinkler' && plants.some((p: any) => p.sp.pests.fungal >= 0.6))
    add(
      'warn',
      'Sprinklers wet the leaves of disease-prone crops every time they run.',
      'Drip or hand-water at the base in the morning.',
    );
  if (cond.soil === 'clay' && plants.some((p: any) => p.sp.tags.includes('rootcrop')))
    add(
      'warn',
      'Root crops fork and stunt in heavy clay.',
      'Raised beds with added grit and compost help.',
    );
  if (cond.soil === 'sandy' && cond.irrigation === 'none' && cond.rain < 15)
    add('warn', 'Sandy soil holds little water and there is no irrigation.', '');
  if (plants.some((p: any) => p.sp.tags.includes('groundcover')) || cond.mulch)
    add('good', 'Covered soil holds moisture, stays cooler and grows fewer weeds.', '');
  if ((cond.weeding || 'monthly') === 'none' && !cond.mulch && ratio < 0.8)
    add('warn', 'Bare soil, no mulch and no weeding: the weeds will win.', '');
  const plan: string = cond.planting || 'calendar';
  if (plan === 'once' && plants.some((p: any) => p.sp.frost >= 0) && cl.frostFree < 40)
    add(
      'serious',
      'Everything sown on day one, tender crops included, in a climate with spring frosts.',
      'Tomatoes, beans and squash die at 0 °C and their seed rots in soil below 12 to 16 °C. '
    + 'Sow hardy crops first and the tender ones after the last frost.',
    );
  else if (cl.frostFree < 40 && plants.some((p: any) => p.sp.frost >= 0))
    add(
      'info',
      'Hardy crops go in as soon as the soil reaches their germination temperature; tender ones wait for the last frost.',
      '',
    );
  if (plan === 'succession')
    add(
      'good',
      'Quick crops are resown every three weeks, so the harvest comes in a steady trickle rather than one glut.',
      '',
    );
  else if (plants.some((p: any) => p.sp.mat <= 7 && p.sp.yieldKg > 0 && p.sp.area <= 0.1))
    add(
      'info',
      'Quick salad and root crops all sown at once will all be ready the same fortnight.',
      'Succession sowing (a short row every three weeks) spreads the harvest out.',
    );
  const bedT: string = cond.bed || 'ground';
  if (bedT === 'container' && cond.irrigation === 'none')
    add(
      'serious',
      'Containers with no irrigation dry out within a day or two of summer heat.',
      'Pots need watering daily in summer, or a drip line on a timer.',
    );
  if (bedT === 'container')
    add(
      'info',
      'Watering flushes nutrients out of pots.',
      'Feed little and often, or mix slow-release fertiliser in.',
    );
  if (bedT === 'raised')
    add('good', 'A raised bed warms earlier in spring and drains after heavy rain.', '');
  const cover: string = cond.cover || 'none',
    mesh: boolean = cover === 'mesh' || cover === 'both',
    fence: boolean = cover === 'fence' || cover === 'both';
  const wild: string = cond.wildlife || 'low';
  if (wild !== 'low' && !fence)
    add(
      'serious',
      wild === 'deer'
        ? 'Deer and rabbits visit and the bed is not fenced.'
        : 'Rabbits visit and the bed is not fenced.',
      wild === 'deer'
        ? 'Deer jump anything under about 2 m.'
        : 'Chicken wire 1 m high, buried 20 cm, keeps rabbits out.',
    );
  else if (wild !== 'low') add('good', 'The fence keeps out the browsers.', '');
  const bras: any = plants.filter((p: any) => p.sp.fam === 'brassica');
  if (bras.length && !mesh)
    add(
      'warn',
      'Brassicas without mesh: cabbage white butterflies will lay on them all summer.',
      'Fine insect mesh from planting keeps caterpillars and flea beetles off entirely.',
    );
  if (mesh && plants.some((p: any) => p.sp.poll >= 0.5))
    add(
      'warn',
      'Mesh also keeps out the bees that squash, cucumbers, melons and strawberries need.',
      'Lift the mesh while they flower, or hand-pollinate.',
    );
  return F;
}
export function findingsPastureStatic(cond: PastureCond, stock: Counts): Finding[] {
  const F: any[] = [];
  const add = (sev: string, text: string, lesson: string): number => F.push({ sev, text, lesson });
  const groups: any = Object.entries(stock)
                            .filter(([id, n]) => n > 0 && PA[id])
                            .map(([id, n]) => ({ sp: PA[id], n }));
  if (!groups.length)
    return [{ sev: 'info', text: 'Add some animals to get a reading.', lesson: '' }];
  const A: number = cond.area;
  const AU: number = groups.reduce((s: number, g: any) => s + g.n * g.sp.au, 0);
  const ratio: number = AU / (A * CAPACITY[cond.climate]);
  const nOf = (id: string): number => {
    const g: any = groups.find((x: any) => x.sp.id === id);
    return g ? g.n : 0;
  };
  if (ratio > 1.6)
    add(
      'critical',
      `Stocked at ${ratio.toFixed(1)}× what this pasture can carry (${AU.toFixed(1)} animal units on ${A} ha).`,
      'Grass is the limit. Overstocked pasture goes bare by midsummer and stays mud all winter.',
    );
  else if (ratio > 1.1)
    add(
      'serious',
      `Stocked at ${ratio.toFixed(1)}× carrying capacity; hay will have to make up the difference.`,
      '',
    );
  else if (ratio > 0.3)
    add('good', `Stocking is ${Math.round(ratio * 100)}% of carrying capacity.`, '');
  if ((cond.scenario || 'none') !== 'none')
    add(
      'info',
      // eslint-disable-next-line hard/max-len -- one whole message
      `Planning for a ${({ drought: 'summer drought', wet: 'wet summer', heatwave: 'heatwave', hardwinter: 'hard winter' } as Record<string, string>)[cond.scenario]}: the run includes it.`,
      '',
    );
  const NP: number = Number(cond.paddocks) || 1,
    stay: number = Number(cond.stay) || 7,
    restD: number = (NP - 1) * stay;
  const grazers: any = groups.filter((g: any) => g.sp.dm >= 1);
  const smallR: boolean = groups.some((g: any) => ptag(g.sp, 'smallrum'));
  const deadEnd: boolean = groups.some(
    (g: any) => (ptag(g.sp, 'cattle') || ptag(g.sp, 'equine')) && !ptag(g.sp, 'camelid'),
  );
  if (grazers.length) {
    if (NP === 1)
      add(
        smallR ? 'serious' : 'warn',
        'Continuous grazing: the animals pick the best grass to the ground and never leave it alone to regrow.',
        smallR
          ? 'Sheep and goats on the same ground all year also graze straight over the larvae they dropped last month.'
          : 'Cattle on one paddock graze patches to the roots and leave the rest to go rank.',
      );
    else {
      if (restD < 21)
        add(
          'warn',
          `${NP} paddocks at ${stay} days gives each only ${restD} days of rest: too short for grass to get back into its fast-growth phase.`,
          'Three weeks of rest in the growing season is the floor; more in a drought.',
        );
      else if (restD > 75)
        add(
          'warn',
          `${restD} days of rest per paddock: in the growing season grass will go to seed before the animals return.`,
          'Shorten the stay or add animals when the grass outruns them; a mower or hay cut rescues it.',
        );
      else add('good', `${NP} paddocks at ${stay} days: each rests ${restD} days.`, '');
      if (stay > 7)
        add(
          'warn',
          `${stay} days on a paddock is long enough for animals to graze the first regrowth a second time.`,
          'Short stays (one to five days) stop back-grazing and keep the residual.',
        );
      if (smallR && restD < 28 && !deadEnd)
        add(
          'warn',
          'Rest under four weeks leaves live worm larvae waiting when the sheep return.',
          '',
        );
      if (smallR && restD >= 28)
        add('good', 'Paddocks rest long enough for most worm larvae to die.', '');
    }
    if (smallR && deadEnd && NP > 1)
      add(
        'good',
        'Cattle or horses in the rotation act as dead-end hosts for sheep and goat worms.',
        '',
      );
    if (NP > 1) {
      const lay: string = cond.layout || 'lane';
      if (lay === 'corner')
        add(
          'critical',
          `Shelter and water in one corner: the mob spends ${Math.round(((NP - 1) / NP) * 100)}% of the rotation in paddocks that reach neither.`,
          'A laneway with a gate into every paddock, or a trough in each paddock, is the first thing to build before rotating.',
        );
      else if (lay === 'portable') {
        add('good', 'A trough in every paddock keeps water within reach.', '');
        if (
          groups.some((g: any) => g.sp.shelter || g.sp.heat <= 28 || g.sp.rainHater) &&
          cond.shelter !== 'none'
        )
          add(
            'warn',
            'Shelter is only reachable from the home paddock; the heat- and rain-sensitive animals will be caught out.',
            'Hedges, trees or a mobile shade shelter in each paddock make up for it.',
          );
      } else
        add(
          'good',
          'A laneway connects every paddock to the shelter and water, for about 8% of the grazing.',
          '',
        );
    }
  }
  const goats: any = groups.find((g: any) => g.sp.id === 'goat');
  if (goats && !cond.browse)
    add(
      'warn',
      'Goats on plain grass graze close and pick up worms like sheep.',
      'Goats are browsers. Hedges, brambles and scrub keep their heads up and their worm counts down.',
    );
  else if (goats && cond.browse)
    add('good', 'Goats with scrub to browse take most of their diet above the larvae.', '');
  const vetMode: string = cond.vet === 'routine' ? 'blanket' : cond.vet || 'minimal';
  if (vetMode === 'blanket' && smallR)
    add(
      'warn',
      'Blanket worming on a calendar will breed resistant worms.',
      'Egg counts and FAMACHA eyelid checks pick out the few animals that need treating.',
    );
  if (vetMode === 'targeted' && smallR)
    add('good', 'Targeted worming keeps the dewormer working.', '');
  if (NP >= 16 && stay <= 2 && grazers.length)
    add(
      'info',
      `Moving the mob every ${stay === 1 ? 'day' : stay + ' days'} is about ${Math.round(365 / stay)} moves a year.`,
      'Grazing trials find intensive mob grazing grows about the same grass and gain per '
    + 'hectare as a well-run four-to-eight-paddock rotation. It buys control, not extra grass.',
    );
  if (cond.haycut && NP > 1)
    add('good', 'Surplus paddocks get cut for hay instead of going to seed.', '');
  if (cond.haycut && NP === 1)
    add(
      'info',
      'Hay cutting needs a spare paddock: with one paddock there is nothing to shut up for a cut.',
      '',
    );
  if (
    cond.feed === 'none' &&
    CLIMATES[cond.climate].frostFree < 40 &&
    groups.some((g: any) => g.sp.dm >= 1)
  )
    add(
      'serious',
      'No winter hay in a climate where grass stops growing for months.',
      'Count on 1.5 kg of hay a day per ewe and 12 kg per cow from first frost to spring.',
    );
  const vulnerable: any = groups.filter((g: any) => g.sp.vuln[1] >= 0.4 && !g.sp.guard);
  const guards: any = groups.filter((g: any) => g.sp.guard && !g.sp.alarm);
  if (vulnerable.length && cond.predators !== 'low' && !guards.length)
    add(
      'critical',
      // eslint-disable-next-line hard/max-len -- one whole message
      `${vulnerable.map((g: any) => g.sp.name).join(', ')} with ${cond.predators === 'high' ? 'wolves and cougars' : 'coyotes'} around and no guardian animal.`,
      'Fences slow predators; guardians stop them. A guardian dog is the strongest; a single '
    + 'donkey or gelded llama handles a lone coyote but not a pack.',
    );
  guards.forEach((g: any) => {
    if (g.sp.lone && g.n > 1)
      add(
        'serious',
        `${g.n} ${plural(g.sp.name, g.n)}: they will bond with each other, not the flock.`,
        'Guardian equines and llamas work alone. Two of them are pets with a flock in the background.',
      );
    if (g.sp.id === 'lgd' && cond.predators === 'high' && g.n < 2)
      add(
        'warn',
        'One guardian dog against wolves or cougars is a brave dog in trouble.',
        'Large predators need two or more dogs working together.',
      );
  });
  if (groups.some((g: any) => ptag(g.sp, 'dogHater')) && nOf('lgd') > 0)
    add(
      'serious',
      'Donkeys or mules with a guardian dog: the equines will attack the dog.',
      'Pick one guardian type per field.',
    );
  if (nOf('llama') > 0 && nOf('lgd') > 0)
    add('warn', 'Llamas and guardian dogs rarely trust each other.', '');
  groups.forEach((g: any) => {
    const sp: any = g.sp;
    if (
      g.n < sp.social &&
      !(
        ptag(sp, 'camelid') &&
        groups.filter((x: any) => ptag(x.sp, 'camelid')).reduce((s: any, x: any) => s + x.n, 0) >= 2
      ) &&
      !(sp.id === 'horse' && groups.some((x: any) => x.sp.id !== 'horse' && ptag(x.sp, 'equine')))
    )
      add(
        'serious',
        `A single ${sp.name.toLowerCase()} is a lonely ${sp.name.toLowerCase()}.`,
        'Herd and flock animals pace, call and go off their feed when kept alone.',
      );
    if (ptag(sp, 'male') && g.n > 1 && sp.id !== 'rooster')
      add('critical', `${g.n} ${plural(sp.name, g.n)} will fight.`, '');
    if (sp.id === 'rooster' && g.n > Math.max(1, Math.floor(nOf('hen') / 8)))
      add(
        'serious',
        `${g.n} roosters for ${nOf('hen')} hens: fights, and hens with bare backs.`,
        'One rooster per eight to ten hens.',
      );
    if (ptag(sp, 'escapes') && cond.fence === 'basic')
      add(
        'serious',
        `${sp.name}s climb or squeeze through post and wire.`,
        'Goats need woven wire or electric at nose height.',
      );
    if (ptag(sp, 'rooter') && cond.fence === 'basic')
      add(
        'warn',
        'Pigs root under post and wire.',
        'A hot wire at snout height is the usual answer.',
      );
    if (ptag(sp, 'visibleFence') && cond.fence === 'electric')
      add('info', 'Horses need the electric fence to be visible tape, not thin wire.', '');
    if (sp.coop && cond.shelter !== 'barn')
      add(
        cond.predators === 'low' ? 'serious' : 'critical',
        `${sp.name}s with no coop to lock at night.`,
        'Raccoons, weasels and owls take poultry after dark whatever the fence.',
      );
    if (sp.shelter && cond.shelter === 'none')
      add('serious', `${sp.name}s need shelter from heat and cold.`, '');
    if (sp.heat <= 28 && CLIMATES[cond.climate].peak >= 31 && cond.shelter === 'none')
      add(
        'critical',
        `${sp.name}s in a ${CLIMATES[cond.climate].peak} °C summer with no shade.`,
        'Alpacas, pigs and rabbits die of heat stroke in an afternoon.',
      );
    if (sp.rainHater && cond.shelter === 'none' && cond.rain >= 20)
      add('warn', 'Goats hate rain and have nowhere to get out of it.', '');
    if (sp.id === 'ram' && nOf('sheep') > 0)
      add(
        'info',
        'A ram with the ewes means lambs next spring, and a flock that is twice the size to feed and guard.',
        '',
      );
    if (sp.id === 'rabbit' && g.n >= 2) add('warn', 'Rabbits breed every six weeks.', '');
  });
  if (nOf('turkey') > 0 && nOf('hen') + nOf('rooster') > 0)
    add(
      'critical',
      'Turkeys with chickens: blackhead disease.',
      'Chickens carry it harmlessly; turkeys die of it. Separate runs, separate ground.',
    );
  if (groups.some((g: any) => ptag(g.sp, 'eatsChicks')) && groups.some((g: any) => ptag(g.sp, 'poultry')))
    add('serious', 'Pigs with free-ranging poultry eat chicks and eggs.', '');
  {
    const eaters: any = groups.filter(
      (g: any) => PASTURE_GRAIN[g.sp.id] && !ptag(g.sp, 'dog') && !ptag(g.sp, 'cat'),
    ),
      kg: number = eaters.reduce((t: number, g: any) => t + g.n * PASTURE_GRAIN[g.sp.id], 0),
      open: boolean = (cond.storage || 'open') === 'open',
      nc: number = nOf('barncat'),
      ctl: string = cond.rodents || 'none';
    if (kg > 0.3 && open && !nc && ctl === 'none')
      add(
        kg > 1.5 ? 'serious' : 'warn',
        'Feed in open sacks with nothing hunting rats and mice.',
        'Put the feed in lidded metal bins first, then keep a pair of barn cats or run traps before numbers build.',
      );
    else if (kg > 0.3 && !open) add('good', 'Feed in metal bins: little for rats to live on.', '');
    if (nc && kg > 0.3)
      add(
        'good',
        `${nc} barn ${nc === 1 ? 'cat' : 'cats'} on patrol.`,
        'Cats keep a clean barn clean. They cannot be counted on to clear a colony that is already dug in.',
      );
    if (nc && cond.shelter === 'none')
      add('warn', 'Barn cats with no barn: a cat that has nowhere dry hunts elsewhere.', '');
    if (ctl === 'bait' && (nc || nOf('lgd') > 0))
      add(
        'serious',
        'Poison bait with cats or dogs about.',
        'Anticoagulant baits stay in the rat. Cats and dogs that eat poisoned rats can bleed to death. Use traps or bins instead.',
      );
    if (nc && groups.some((g: any) => ['sheep', 'goat', 'dairygoat'].includes(g.sp.id)) && open)
      add(
        'info',
        'Keep the cats out of hay and grain fed to ewes and does.',
        'Young cats can shed toxoplasma, a common cause of abortion in sheep and goats. Neutered adult cats and covered feed cut the risk.',
      );
  }
  if (nOf('goat') > 0 && nOf('sheep') > 0 && cond.paddocks === '1')
    add(
      'warn',
      'Goats and sheep on the same ground all year share and multiply gut worms.',
      'Rotate, or run cattle through the same paddocks.',
    );
  if (groups.some((g: any) => ptag(g.sp, 'cattle')) && groups.some((g: any) => ptag(g.sp, 'smallrum')))
    add('good', 'Cattle grazing with sheep or goats breaks the parasite cycle.', '');
  if (cond.paddocks !== '1')
    add('good', 'Rotational grazing rests the grass and starves the worm larvae.', '');
  if (cond.water === 'none') add('critical', 'No water.', '');
  if (cond.water === 'pond' && groups.some((g: any) => ptag(g.sp, 'cattle')))
    add(
      'warn',
      'Cattle standing in the pond foul it and spread disease.',
      'Fence the pond and pump to a trough.',
    );
  if (cond.water === 'pond' && groups.some((g: any) => ptag(g.sp, 'waterfowl')))
    add('good', 'Ducks and geese with a pond are happy birds.', '');
  if (cond.vet === 'minimal' && groups.some((g: any) => ptag(g.sp, 'smallrum')))
    add('warn', 'No routine worming or hoof care for sheep and goats.', '');
  if (nOf('hive') > 0)
    add(
      (cond.clover || 'some') === 'none' ? 'warn' : 'good',
      (cond.clover || 'some') === 'none'
        ? 'A hive on grass with no clover or flowers has little to forage.'
        : 'Bees work the clover and hedges; honey follows the flowers, not the grass.',
      '',
    );
  const birth: string = cond.birthing || 'spring';
  const breeders: any = groups.filter(
    (g: string) =>
      ['goat', 'dairygoat', 'cow', 'dairycow'].includes((g as any).sp.id) ||
      ((g as any).sp.id === 'sheep' && nOf('ram') > 0),
  );
  if (breeders.length) {
    if (birth === 'winter' && cond.shelter !== 'barn')
      add(
        'serious',
        'Late-winter births without a barn.',
        'Newborns die of cold and wet within hours. Lamb or calve in spring with the grass, or under cover.',
      );
    else if (birth === 'spring')
      add(
        'good',
        'Births timed to the spring grass flush, when the mothers need the most feed.',
        '',
      );
    else if (birth === 'autumn')
      add(
        'info',
        'Autumn births: the mothers milk on autumn grass and hay. Fine in mild climates, hard in cold ones.',
        '',
      );
  }
  if (birth === 'none' && groups.some((g: any) => ptag(g.sp, 'dairy')))
    add(
      'warn',
      'Dairy animals with no breeding: the milk stops when the current lactation ends.',
      'A cow or doe milks for about ten months after giving birth, then needs a dry spell and another pregnancy.',
    );
  const clov: string = cond.clover || 'some';
  if (
    clov === 'lots' &&
    groups.some((g: any) => ptag(g.sp, 'cattle') || g.sp.id === 'sheep' || g.sp.id === 'dairygoat')
  )
    add(
      'serious',
      'A clover-heavy sward with cattle or sheep: bloat risk.',
      'Keep clover under about half the sward, feed hay before moving stock onto lush regrowth,'
    + ' and avoid moving them onto wet clover when they are hungry.',
    );
  else if (clov !== 'none') add('good', 'Clover fixes nitrogen for the grass.', '');
  if ((cond.coopSpace || 'standard') === 'cramped' && groups.some((g: any) => ptag(g.sp, 'poultry')))
    add(
      'serious',
      'Cramped poultry: feather pecking, disease and fewer eggs.',
      'About 0.4 m² of coop and 1 m² of run per hen.',
    );
  if (nOf('broiler') > 0 && CLIMATES[cond.climate].peak >= 30)
    add(
      'warn',
      'Broilers in a hot climate.',
      'Fast-growing meat birds overheat above about 27 °C. Raise them in spring and autumn, with shade and airflow.',
    );
  if ((nOf('weaner') > 0 || nOf('broiler') > 0 || nOf('quail') > 0) && cond.feed === 'none')
    add(
      'critical',
      'Broilers, weaners and quail live on bought feed.',
      'They cannot finish on pasture alone. Set supplementary feed to year-round.',
    );
  return F;
}
