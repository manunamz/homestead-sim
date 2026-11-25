import type { AqAnimal, AqCond, AqPlant, Compat, GardenCond, GardenPlant, PastureAnimal, PastureCond } from './types';
import { AQ_A, AQ_P, GP, PA } from './lookup';
import { PASTURE_GRAIN, ptag } from './pasture-rules';
import { has, overlap } from './util';

// COMPATIBILITY
const SEV: Record<string, number> = { n: 0, g: 1, w: 2, b: 3 };
function worst(list: string[][]): Compat {
  let cls: string = 'n',
    why: string[] = [];
  list.forEach(([c, t]: string[]) => {
    if (SEV[c] > SEV[cls]) cls = c;
    if (t) why.push(t);
  });
  if (cls === 'g') why = why.filter((_, i) => list[i][0] === 'g');
  return { cls, why: [...new Set(why)].join(' ') };
}
export function compatAquarium(a: string, b: string): Compat {
  const L: string[][] = [];
  const A: AqAnimal = AQ_A[a] || null,
    B: AqAnimal = AQ_A[b] || null,
    PA: AqPlant = AQ_P[a] || null,
    PB: AqPlant = AQ_P[b] || null;
  if (A && B) {
    const to: number = overlap(A.temp, B.temp);
    if (to < 0)
      L.push([
        'b',
        `No shared comfortable temperature (${A.temp.join('–')} vs ${B.temp.join('–')} °C).`,
      ]);
    else if (to < 2) L.push(['w', 'Their temperature ranges barely overlap.']);
    if (overlap(A.ph, B.ph) < 0) L.push(['b', 'They want incompatible pH.']);
    if (overlap(A.gh, B.gh) < 0) L.push(['w', 'One wants soft water, the other hard.']);
    const pair = (x: AqAnimal, y: AqAnimal): void => {
      if (has(x, 'nipper') && (has(y, 'longfin') || has(y, 'slow')))
        L.push(['b', `${x.name} nips ${y.name}'s fins.`]);
      if (has(x, 'territorial') && has(y, 'longfin') && !has(y, 'territorial'))
        L.push(['b', `${x.name} attacks flashy, long-finned fish like ${y.name}.`]);
      if (has(x, 'active') && has(y, 'slow'))
        L.push(['w', `${x.name} is too boisterous for slow ${y.name}.`]);
      if (has(x, 'mbuna') && !has(y, 'mbuna'))
        L.push(['b', `${x.name} harasses anything that is not another Malawi cichlid.`]);
      if (
        has(x, 'aggressive') &&
        !has(y, 'aggressive') &&
        !has(y, 'mbuna') &&
        y.cm < x.cm * 1.3 &&
        !has(y, 'invert')
      )
        L.push(['b', `${x.name} bullies smaller tankmates like ${y.name}.`]);
      if (
        has(x, 'bottomTerritorial') &&
        x.id !== y.id &&
        (has(y, 'bottom') || has(y, 'bottomTerritorial'))
      )
        L.push(['b', `${x.name} drives ${y.name} off the bottom.`]);
      if (has(x, 'eatsSnails') && has(y, 'snail') && x.id !== y.id)
        L.push(['b', `${x.name} eats ${y.name}.`]);
      if (has(x, 'clawed') && (has(y, 'bottom') || has(y, 'slow')) && !has(y, 'invert'))
        L.push(['b', `${x.name} grabs slow or bottom-dwelling ${y.name}.`]);
      if (has(x, 'turnsNipper') && (has(y, 'slow') || has(y, 'tall')))
        L.push(['w', `Adult ${x.name} rasp the slime off slow, flat-sided fish like ${y.name}.`]);
      if (has(y, 'gilled') && (has(x, 'active') || has(x, 'nipper') || has(x, 'small')))
        L.push(['b', `${x.name} nips at ${y.name}'s gills, and may end up eaten.`]);
      if (has(y, 'slowfeeder') && !has(x, 'bottom') && !has(x, 'invert') && x.cm >= 4)
        L.push(['w', `${x.name} eats everything before ${y.name} finds it.`]);
      if (has(x, 'bigpredator') && y.cm < 14) L.push(['b', `${x.name} will eat ${y.name}.`]);
      else if (has(x, 'predator') && (y.cm <= 4.5 || has(y, 'shrimp')))
        L.push(['b', `Adult ${x.name} eat ${y.name}.`]);
      else if (
        has(y, 'shrimp') &&
        (has(x, 'shrimpeater') ||
          (!has(x, 'bottom') &&
            !has(x, 'invert') &&
            !has(x, 'algae') &&
            x.cm >= (has(y, 'bigshrimp') ? 11 : 5.5)))
      )
        L.push(['b', `${x.name} hunts ${y.name}.`]);
      else if (
        has(y, 'shrimp') &&
        !has(x, 'invert') &&
        !has(x, 'bottom') &&
        x.cm >= 3 &&
        has(y, 'breeds')
      )
        L.push(['w', `${x.name} eats ${y.name} young, so the colony will not grow.`]);
      if (has(y, 'snail') && (has(x, 'bigpredator') || has(x, 'mbuna')))
        L.push(['b', `${x.name} crushes snails.`]);
      if (
        has(x, 'bottom') &&
        !has(y, 'bottom') &&
        !has(y, 'invert') &&
        !has(y, 'predator') &&
        !has(y, 'bigpredator') &&
        !has(y, 'mbuna') &&
        y.cm < 10
      )
        L.push(['g', 'Different levels of the tank, no competition.']);
      if (
        (has(x, 'algae') || has(x, 'algaeStrong')) &&
        has(x, 'invert') &&
        !has(y, 'invert') &&
        y.cm < 5 &&
        !has(y, 'shrimpeater')
      )
        L.push(['g', `${x.name} cleans up after small fish without being eaten.`]);
    };
    pair(A, B);
    pair(B, A);
    if (a === b) {
      if (has(A, 'territorial')) L.push(['b', 'Two males fight until one dies.']);
      else if (has(A, 'bottomTerritorial'))
        L.push(['b', 'One per tank: they fight over the floor.']);
      else if (has(A, 'onemale') || A.id === 'gourami')
        L.push(['w', 'Males squabble; keep one male.']);
      else if (has(A, 'aggressive') && A.school <= 1)
        L.push(['w', 'Two of these will spar unless the tank is huge.']);
      else if (A.school > 1) L.push(['g', 'Schooling fish need their own kind.']);
    }
    if (has(A, 'anabantoid') && has(B, 'anabantoid') && a !== b)
      L.push(['w', 'Close cousins that squabble.']);
    if (has(A, 'hardwater') && has(B, 'hardwater'))
      L.push(['g', 'Both like hard, alkaline water.']);
    if (has(A, 'soft') && has(B, 'soft')) L.push(['g', 'Both like soft, acidic water.']);
    if (has(A, 'coldwater') && has(B, 'coldwater')) L.push(['g', 'Both happy unheated.']);
  } else if ((A && PB) || (B && PA)) {
    const F: AqAnimal = A || B,
      P: AqPlant = PA || PB;
    if (has(F, 'herbivore') && P.tough < 0.5)
      L.push(['b', `${F.name} eats soft plants like ${P.name}.`]);
    if (has(F, 'digger') && !P.floating && P.tough < 0.7)
      L.push(['b', `${F.name} digs up rooted plants like ${P.name}.`]);
    else if (has(F, 'digger') && P.tough >= 0.7)
      L.push(['g', `${P.name} grows on rock and wood, out of reach of a digger.`]);
    if (has(F, 'shrimp') && P.cover >= 0.7)
      L.push(['g', 'Dense cover where shrimp and their young hide.']);
    if (has(F, 'territorial') && P.floating) L.push(['g', 'Bettas rest under floating leaves.']);
    if (has(F, 'sensitive') && P.cover >= 0.5) L.push(['g', 'Shy fish settle faster with cover.']);
    if (has(F, 'needsalgae') && P.rate >= 1)
      L.push(['w', 'Fast plants starve the algae otos graze on.']);
    if (has(F, 'hardwater') && P.gh[0] >= 5) L.push(['g', 'Same hard-water preference.']);
    if (has(F, 'coldwater') && P.temp[0] <= 14) L.push(['g', 'Both thrive in cool water.']);
    if (has(F, 'coldwater') && P.temp[0] >= 20)
      L.push(['w', `${P.name} wants warmer water than ${F.name}.`]);
    if (!L.length) L.push(['g', 'Plants give cover and soak up waste.']);
  } else if (PA && PB) {
    if (a !== b) {
      if (PA.floating && PA.shade && !PB.floating && PB.light !== 'low')
        L.push(['w', `${PA.name} shades ${PB.name}, which wants ${PB.light} light.`]);
      if (PB.floating && PB.shade && !PA.floating && PA.light !== 'low')
        L.push(['w', `${PB.name} shades ${PA.name}, which wants ${PA.light} light.`]);
      if ((PA.rate >= 1 && PB.rate < 0.5) || (PB.rate >= 1 && PA.rate < 0.5))
        L.push(['g', 'A fast grower to export nutrients, a slow one for structure.']);
    }
  }
  return worst(L.length ? L : [['n', '']]);
}
export function compatGarden(a: string, b: string): Compat {
  const A: GardenPlant = GP[a],
    B: GardenPlant = GP[b];
  const L: string[][] = [];
  if (!A || !B) return { cls: 'n', why: '' };
  if (a === b) {
    if (A.tags.includes('windPollinated')) L.push(['g', 'Corn pollinates best in a block.']);
    if (A.fam) L.push(['w', 'A block of one family concentrates its pests and diseases.']);
    return worst(L.length ? L : [['n', '']]);
  }
  const pair = (x: GardenPlant, y: GardenPlant): void => {
    if (x.tags.includes('allelopathic'))
      L.push(['b', `${x.name} roots release chemicals that stunt ${y.name}.`]);
    if (x.tags.includes('blightHost') && y.tags.includes('blightHost'))
      L.push(['b', 'Both host late blight; it jumps between them.']);
    if (x.id === 'carrot' && (y.id === 'dill' || y.id === 'fennel'))
      L.push([
        'w',
        `${y.name} can cross with carrot flowers, which matters only if you save carrot seed.`,
      ]);
    if (x.tags.includes('invasive'))
      L.push(['w', `${x.name} spreads by runners and will crowd ${y.name} out.`]);
    if (x.h >= 1.8 && y.h < 1) {
      if (y.tags.includes('shadeTolerant'))
        L.push(['g', `${x.name}'s shade keeps ${y.name} cool in summer.`]);
      else if (y.sun >= 7) L.push(['w', `${x.name} shades sun-hungry ${y.name}.`]);
    }
    if (x.tags.includes('support') && y.tags.includes('climber') && y.id !== 'cucumber')
      L.push(['g', `${y.name} climbs ${x.name}.`]);
    if (x.tags.includes('groundcover') && y.h >= 1.5)
      L.push(['g', `${x.name} shades the soil under ${y.name}, holding moisture.`]);
    if (
      x.tags.includes('groundcover') &&
      y.h <= 0.3 &&
      !y.tags.includes('groundcover') &&
      y.area < 0.15
    )
      L.push(['w', `${x.name} smothers low ${y.name}.`]);
    if ((x.repel || 0) >= 0.3 && y.pests.aphid >= 0.5)
      L.push([
        'g',
        `Mixing ${x.name.toLowerCase()} in makes ${y.name.toLowerCase()} a little harder for pests to find.`,
      ]);
    if (
      (x.attractBen || 0) >= 0.5 &&
      y.pests.aphid >= 0.5 &&
      !(x.fam === 'umbel' && y.id === 'carrot')
    )
      L.push(['g', `${x.name} feeds the predators that eat ${y.name}'s aphids.`]);
    if ((x.attractPoll || 0) >= 0.7 && y.poll >= 0.5)
      L.push(['g', `${x.name} brings the bees ${y.name} needs.`]);
    if (x.id === 'tomato' && y.id === 'corn')
      L.push(['w', 'Tomato fruitworm and corn earworm are the same moth.']);
    if (x.id === 'basil' && y.id === 'tomato')
      L.push(['g', 'Same warmth and water needs; basil scent confuses pests.']);
  };
  pair(A, B);
  pair(B, A);
  if (Math.abs(A.water - B.water) >= 0.3) L.push(['w', 'Very different water needs in one bed.']);
  if (overlap(A.ph, B.ph) < 0) L.push(['w', 'They want different soil pH.']);
  if (A.fam && A.fam === B.fam && !['legume'].includes(A.fam))
    L.push(['w', 'Same family, same pests and diseases.']);
  return worst(L.length ? L : [['n', '']]);
}
export function compatPasture(a: string, b: string): Compat {
  const A: PastureAnimal = PA[a],
    B: PastureAnimal = PA[b];
  const L: string[][] = [];
  if (!A || !B) return { cls: 'n', why: '' };
  if (a === b) {
    if (ptag(A, 'male') && A.id !== 'rooster') L.push(['b', 'Two males fight.']);
    else if (A.id === 'rooster')
      L.push(['w', 'More than one rooster per ten hens means fights and battered hens.']);
    else if (A.lone)
      L.push(['b', 'Two guardians of this kind bond with each other and ignore the flock.']);
    else if (A.id === 'lgd') L.push(['g', 'Two dogs can face a wolf; one cannot.']);
    else if (ptag(A, 'cat'))
      L.push(['g', 'Several neutered cats cover the buildings better than one.']);
    else if (A.social > 1) L.push(['g', 'Herd and flock animals need their own kind.']);
    else if (A.id === 'rabbit') L.push(['w', 'Two rabbits are forty by autumn.']);
    return worst(L.length ? L : [['n', '']]);
  }
  const pair = (x: PastureAnimal, y: PastureAnimal): void => {
    if (ptag(x, 'dogHater') && ptag(y, 'dog')) L.push(['b', `${x.name} attacks guardian dogs.`]);
    if (x.id === 'llama' && ptag(y, 'dog')) L.push(['w', 'Llamas distrust dogs, guardian or not.']);
    if (x.guard && !x.alarm && y.vuln[1] >= 0.4 && !ptag(y, 'poultry'))
      L.push(['g', `${x.name} protects ${y.name} from coyotes and dogs.`]);
    if (x.alarm && ptag(y, 'poultry') && x.id !== y.id)
      L.push(['g', `${x.name} sounds the alarm for ${y.name}.`]);
    if (x.id === 'lgd' && ptag(y, 'poultry'))
      L.push(['g', 'A good guardian dog covers the poultry too.']);
    if (ptag(x, 'cattle') && ptag(y, 'smallrum'))
      L.push(['g', 'Cattle grazing with sheep or goats breaks the worm cycle.']);
    if (ptag(x, 'equine') && !x.guard && ptag(y, 'smallrum'))
      L.push(['g', 'Horses graze what sheep leave and share few parasites.']);
    if (x.id === 'goat' && y.id === 'sheep')
      L.push(['w', 'Goats dominate sheep at the hay rack and share their worms.']);
    if (x.id === 'turkey' && (y.id === 'hen' || y.id === 'rooster'))
      L.push(['b', 'Chickens carry blackhead disease that kills turkeys.']);
    if (ptag(x, 'eatsChicks') && ptag(y, 'poultry'))
      L.push(['b', `${x.name} eats chicks and eggs.`]);
    if (ptag(x, 'cat') && ptag(y, 'poultry'))
      L.push(
        y.id === 'quail'
          ? ['w', 'Cats take quail that are not shut in a barn or solid hutch.']
          : ['g', 'Cats keep rats off the feed, eggs and chicks, and leave grown birds alone.'],
      );
    if (x.id === 'goose' && (y.id === 'hen' || y.id === 'rooster' || y.id === 'turkey'))
      L.push(['w', 'Geese bully chickens.']);
    if (ptag(x, 'poultry') && ptag(y, 'cattle'))
      L.push(['g', 'Poultry following cattle break up dung and the fly cycle.']);
    if (x.id === 'hive' && ptag(y, 'grazer'))
      L.push(['g', 'Bees pollinate the clover that feeds the grazers.']);
    if (x.id === 'donkey' && y.id === 'horse')
      L.push(['g', 'A donkey is good company for a lone horse.']);
    if (ptag(x, 'cat') && PASTURE_GRAIN[y.id] && !ptag(y, 'poultry'))
      L.push(['g', 'Fewer rats in the feed store means less waste and disease.']);
    if (ptag(x, 'rooter') && ptag(y, 'grazer'))
      L.push(['w', `${x.name} turns the grazing into mud.`]);
  };
  pair(A, B);
  pair(B, A);
  return worst(L.length ? L : [['n', '']]);
}
