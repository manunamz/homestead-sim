// each line is one whole message.
/* eslint-disable hard/max-len, @stylistic/max-len */
import { GP, PA } from '../sim/lookup';
import { el, fmt } from './dom';
import { cur, isAq, state } from './state';

// checklist explainers
// Each entry returns {why, fix, detail}. `detail` uses the user's own numbers so a failed item says what is wrong here, not in general.
const ROLE_INFO: Record<string, any> = {
  // aquarium
  'Nitrate sink (fast plants)': (): any => ({
    why: 'Nitrate is the end of the nitrogen cycle. It only leaves the tank through water changes or plants. Fast growers pull it out as they grow and starve algae of it.',
    fix: 'Add a few fast-growing plants such as hornwort, vallisneria, water wisteria or a floating plant. Anubias and java fern give cover but take up little.',
  }),
  'Algae grazer': (): any => ({
    why: 'Otocinclus, nerite snails, amano shrimp and bristlenose plecos keep glass and leaves clean between your maintenance. They polish; they do not fix the light and nutrient surplus that grows algae.',
    fix: 'Add a grazer that suits your water and tank size.',
  }),
  'Clean-up crew': (): any => ({
    why: 'Bottom dwellers and invertebrates eat leftover food before it rots into ammonia.',
    fix: 'Add corydoras, shrimp or snails that suit your water.',
  }),
  Filtration: (): any => ({
    why: 'Filter media is where the nitrifying bacteria live. With no filter, ammonia has nowhere to go but the fish.',
    fix: 'Even a sponge filter on an air pump changes everything.',
  }),
  'Regular water changes': (x: any): any => ({
    detail: `You change ${x.c.wc}% a week.`,
    why: 'Water changes are the only way nitrate leaves an unplanted tank, and they replace the minerals that hold pH steady.',
    fix: 'Change at least 15% a week; 25 to 50% is typical.',
  }),
  'Stocking within filter capacity': (x: any): any => {
    const r: number = x.m.TB0 / Math.max(x.m.capUnits, 0.5);
    return {
      detail: `Your fish will produce about ${fmt(r, 1)}× the waste this filter and volume can process once they are adult.`,
      why: 'Waste scales with body mass and food, not body length. A 20 cm goldfish makes about as much as fifteen tetras.',
      fix: 'Stock for the adult sizes: fewer or smaller fish, a bigger tank, or a stronger filter.',
    };
  },
  'KH buffer for the pH': (x: any): any => ({
    detail: `KH ${x.c.kh} °dKH with ${x.c.wc}% weekly changes${x.m.peak && x.m.peak.ph < 6.2 ? `: the pH fell to ${fmt(x.m.peak.ph, 1)}` : ''}.`,
    why: 'Nitrifying bacteria turn ammonia into acid and use up carbonate hardness (KH) as they go. While KH lasts, pH barely moves. When it runs out, pH drops fast, the bacteria stall below about 6.2 and ammonia and nitrite climb.',
    fix: 'Change more water each week, since each change brings KH back up to your tap\'s level. Or add crushed coral or aragonite to the filter for a steady buffer. Blackwater fish that want a low pH need large changes, not zero KH.',
  }),
  'Tap water treated': (x: any): any => ({
    detail: `Water goes in untreated, carrying ${x.c.tapTreat}.`,
    why: 'Utilities add chlorine or chloramine to kill bacteria in the pipes. In a tank they kill the filter bacteria too, and burn the gills of fish and shrimp. Chlorine gasses off in a day; chloramine does not.',
    fix: 'Add water conditioner (dechlorinator) to every bucket of new water. It costs pennies per change.',
  }),
  'Quarantine for new fish': (x: any): any => ({
    detail: x.m.ichCarried
          ? 'This batch was carrying ich, and it went straight into the display tank.'
          : 'This batch went straight into the display tank. It happened to be clean this time.',
    why: 'About a third of shop batches carry ich or another parasite. Ich runs a life cycle on the fish, then in a cyst on the glass, then as free swimmers. Each cycle multiplies it, taking about a week at 25 °C and three weeks at 15 °C. Once it is in the display tank every fish is exposed.',
    fix: 'Keep new fish in a bare quarantine tank with a sponge filter for four weeks before they join the others. To treat ich, raise the temperature to 30 °C for ten days (if every species can take it) or use a medication, and keep it up for two cycles after the last spot.',
  }),
  // garden
  'Fenced where rabbits or deer visit': (x: any): any => ({
    detail: `${x.c.wildlife === 'deer' ? 'Deer and rabbits' : 'Rabbits'} come to this garden and the bed has no fence.`,
    why: 'A rabbit eats seedlings to the ground in a night; deer strip the tops off beans, chard, lettuce and brassicas. Neither cares how well the soil was prepared.',
    fix: 'Chicken wire about 1 m high and buried 20 cm keeps rabbits out. Deer need 2 m, or a double fence they cannot judge. Turn on Crop protection: Fence.',
  }),
  'Sown when the soil is warm enough': (): any => ({
    detail: 'Everything went in on day one, including crops whose seed rots in cold soil or that die at the first frost.',
    why: 'Seeds germinate on soil temperature, not the calendar. Peas and lettuce sprout at about 5 °C; beans, squash and cucumbers need 16 °C and rot below about 12. Tender transplants die at 0 °C.',
    fix: 'Set Planting plan to By the calendar: hardy crops go in as the soil warms, tender ones after the last frost. A raised bed warms a week or two earlier.',
  }),
  'Nitrogen supply': (): any => ({
    detail: 'Hungry crops with no compost: nitrogen will run short by midsummer.',
    why: 'Nitrogen is the nutrient plants use most and rain washes out fastest. Beans and peas fix their own but pass little to neighbours during the season; most of it leaves in the pods you pick.',
    fix: 'Add compost or well-rotted manure, or grow clover as a living mulch. Dig bean and pea plants back in after harvest to feed next year\'s bed.',
  }),
  'Pollinator flowers': (x: any): any => {
    const crops: string[] = Object.keys(x.stock)
                                  .filter(id => GP[id] && GP[id].poll >= 0.5)
                                  .map(id => GP[id].name);
    return {
      detail: crops.length ? `${crops.join(', ')} need bees to set fruit.` : '',
      why: 'Squash, cucumber, melon, strawberry and most fruit only crop well when bees visit each flower several times. Flowers nearby keep bees in the garden all season.',
      fix: 'Plant borage, lavender, clover, sunflowers, zinnias or cosmos near the bee-dependent crops.',
    };
  },
  'Predator habitat (umbels, marigold)': (): any => ({
    why: 'Ladybirds, hoverflies, lacewings and parasitic wasps eat aphids, but the adults need nectar and pollen first. Small open flowers keep them around.',
    fix: 'Add dill, fennel (in its own corner), sweet alyssum, marigold, yarrow or cosmos.',
  }),
  'Soil cover (mulch or groundcover)': (): any => ({
    why: 'Bare soil loses water to evaporation, overheats and grows weeds that take your crops\' water and nitrogen.',
    fix: 'Turn on mulch (5 to 7 cm), or grow a groundcover such as clover, squash or sweet alyssum.',
  }),
  'No broad-spectrum spray': (): any => ({
    why: 'Insecticide kills the bees and the aphid-eating predators along with the aphids. Aphids bounce back within weeks; their predators take months, so the next outbreak is worse.',
    fix: 'Switch pest control to organic (soap and hand-picking) or none.',
  }),
  'Bed not overplanted': (x: any): any => {
    const used: number = Object.entries(x.stock).reduce(
      (s, [id, n]) => s + (GP[id] ? (n as any) * GP[id].area : 0),
      0,
    );
    return {
      detail: `At full size your plants need about ${fmt(used, 1)} m² in a ${x.c.area} m² bed.`,
      why: 'Spacing is about light, air and roots. Crowded plants shade and starve each other and trap humid air that feeds mildew.',
      fix: 'Plant fewer, or make the bed bigger.',
    };
  },
  // pasture
  'Guardian for vulnerable stock': (): any => ({
    why: 'Sheep, goats, alpacas and poultry cannot defend themselves against coyotes and dogs. Fences slow predators down; guardian animals stop them.',
    fix: 'Add a livestock guardian dog (two against wolves or cougars), or for a small flock facing the odd coyote, a single donkey, mule or gelded llama. Those deter lone canids, not packs or big cats.',
  }),
  'Fencing suits the stock': (x: any): any => {
    const esc: string[] = Object.keys(x.stock)
                                .filter(id => PA[id] && (PA[id].tags.includes('escapes') || PA[id].tags.includes('rooter')))
                                .map(id => PA[id].name);
    return {
      detail:
        x.c.fence === 'none'
          ? 'There is no fence.'
          : esc.length
            ? `${esc.join(' and ')} get through post and wire.`
            : '',
      why: 'Post and wire holds cattle and horses. Goats climb it and pigs root under it.',
      fix: 'Use electric or predator-proof fencing.',
    };
  },
  'Shelter and coop': (x: any): any => ({
    detail:
      x.c.shelter === 'none'
        ? 'There is no shelter.'
        : x.c.shelter === 'shed' && Object.keys(x.stock).some(id => PA[id] && PA[id].coop)
          ? 'Poultry and rabbits need a locked coop, and an open shed is not one.'
          : x.m.paddocks > 1 && x.m.layout !== 'lane'
            ? 'The shelter is only reachable from the home paddock.'
            : '',
    why: 'Poultry need a locked coop at night. Pigs, alpacas and rabbits need shade in heat, and goats need cover from rain.',
    fix: 'Build a barn and coop, and if you rotate, a lane so every paddock reaches it.',
  }),
  'Water reachable from every paddock': (x: any): any => ({
    detail:
      x.c.water === 'none'
        ? 'There is no water at all.'
        : `The trough sits in one corner, so in ${x.m.paddocks - 1} of ${x.m.paddocks} paddocks the animals cannot reach it.`,
    why: 'A cow drinks 30 to 80 litres a day and more in heat; sheep and goats several litres each. Animals without water stop eating within a day and go downhill fast.',
    fix: 'Set the paddock layout to a lane to shelter and water, or a trough in each paddock.',
  }),
  'Stocking within capacity': (x: any): any => {
    const au: number = Object.entries(x.stock).reduce((s, [id, n]) => s + (PA[id] ? (n as any) * PA[id].au : 0), 0);
    return {
      detail: `${fmt(au, 1)} animal units on ${x.c.area} ha is ${fmt(x.m.stockingRatio, 1)}× what this pasture can carry.`,
      why: 'An animal unit is one cow; about five ewes make one. Good temperate pasture carries roughly two per hectare, dry country far less. Overstock and the grass is eaten to the roots, grows back slowly, and the worm load climbs.',
      fix: 'Fewer animals, more land, or plan on buying hay.',
    };
  },
  'Paddocks rested (rotation)': (x: any): any => {
    const rest: number = (x.m.paddocks - 1) * x.m.stay;
    return {
      detail:
        x.m.paddocks === 1
          ? 'With one paddock the grass never gets a rest.'
          : `Each paddock rests ${rest} days between grazings.`,
      why: 'Grass regrows on the time it is left alone. It needs about three weeks in spring and longer in summer to get back to its fast-growth phase.',
      fix: 'Use more paddocks or longer stays so each rests at least 21 days: rest = (paddocks − 1) × days per paddock.',
    };
  },
  'Parasite cycle broken': (x: any): any => {
    const rest: number = (x.m.paddocks - 1) * x.m.stay;
    return {
      detail:
        x.m.paddocks === 1
          ? 'Your sheep or goats graze one paddock all year, so they keep eating the larvae they dropped a few weeks earlier.'
          : `Your paddocks rest ${rest} days, short of the 28 or more larvae need to die off, and there are no cattle or horses grazing with them.`,
      why: 'Sheep and goats pass worm eggs in their dung. The eggs hatch into larvae that climb the grass, and the flock swallows them as it grazes, so the worm load builds up. Two things break the loop: resting a paddock long enough that most larvae die before the flock comes back, or grazing cattle or horses through it, because sheep and goat worms die inside them.',
      fix: 'Rest each paddock at least four weeks (longer in cool, damp climates, where larvae can survive for months), or graze adult cattle or horses with or after the flock.',
    };
  },
  'Companionship met': (x: any): any => {
    const lonely: any = x.res.groups.filter(
      (g: any) =>
        g.n0 < g.sp.social &&
        !(
          g.sp.tags.includes('camelid') &&
          x.res.groups.filter((o: any) => o.sp.tags.includes('camelid')).reduce((s: any, o: any) => s + o.n0, 0) >=
            2
        ) &&
        !(g.sp.id === 'horse' && x.res.groups.some((o: any) => o !== g && o.sp.tags.includes('equine'))),
    )
                                    .map((g: any) => `${g.n0} ${g.sp.name.toLowerCase()} (needs ${g.sp.social}+)`);
    return {
      detail: lonely.length ? `Too few: ${lonely.join(', ')}.` : '',
      why: 'Horses, cattle, sheep, goats, alpacas and poultry are herd or flock animals. A lone one paces, calls and goes off its feed. Guardians are the exception: they should bond with the stock, not with each other.',
      fix: 'Keep at least the group size shown for each species. A donkey is good company for a single horse.',
    };
  },
  'Birthing matched to grass and shelter': (x: any): any => ({
    detail:
      x.c.birthing === 'none'
        ? 'Dairy animals with no breeding: the milk stops when this lactation ends.'
        : x.c.birthing === 'winter'
          ? `Births in late winter with ${x.c.shelter === 'none' ? 'no shelter' : 'only an open shed'}.`
          : 'Autumn births in a cool climate: mothers milk through winter on hay.',
    why: 'A mother\'s feed needs double in the weeks after giving birth, and newborns die of cold and wet within hours. Spring births meet the grass flush with the most food and the mildest weather. Milk only flows after a birth: a cow or doe milks for about ten months, then needs a dry spell and a new pregnancy.',
    fix: 'Time births for spring, or give late-winter births a barn and good hay. Breed dairy animals every year.',
  }),
  'Feed kept from rats': (): any => ({
    detail: 'Feed is in open sacks, with no cats, traps or bins.',
    why: 'Stored grain is what rats and mice live on. They eat and foul it, steal eggs, kill chicks and carry disease.',
    fix: 'Store feed in lidded metal bins, and keep a pair of neutered barn cats or run traps from the start.',
  }),
  'Worming that keeps working': (): any => ({
    why: 'Worming the whole flock on a calendar kills the worms the drug can kill and leaves the resistant ones to breed. Within a few years the drug stops working.',
    fix: 'Switch worming to targeted: treat only the animals that need it, judged by egg counts or eyelid colour. The untreated worms dilute the resistant ones.',
  }),
};
export function renderRoles(box: any, res: any): void {
  const m: any = res.metrics;
  const x: any = {
    c: cur(),
    m,
    res,
    stock: isAq() ? { ...state.stock.aquarium, ...state.plants.aquarium } : state.stock[state.mode],
  };
  const wrap: any = el('div', { class: 'roles' });
  const entries: [string, unknown][] = Object.entries(m.roles).sort((a, b) => (a[1] ? 1 : 0) - (b[1] ? 1 : 0));
  entries.forEach(([k, ok]) => {
    const info: any = (ROLE_INFO[k] || ((): any => ({})))(x);
    const row: any = el('div', { class: 'role ' + (ok ? 'ok' : 'bad') });
    row.append(
      el(
        'div',
        { class: 't' },
        el(
          'span',
          { class: ok ? 'st-good' : 'st-serious', 'aria-hidden': 'true' },
          ok ? '✓ ' : '✗ ',
        ),
        el('span', { class: 'sr', text: ok ? 'Met: ' : 'Not met: ' }),
        k,
      ),
    );
    if (ok) {
      if (info.why)
        row.append(
          el('details', {}, el('summary', { text: 'Why it matters' }), el('p', { text: info.why })),
        );
    } else {
      if (info.detail) row.append(el('p', { class: 'detail', text: info.detail }));
      if (info.why) row.append(el('p', { text: info.why }));
      if (info.fix)
        row.append(el('p', { class: 'fix' }, el('b', { text: 'How to fix: ' }), info.fix));
    }
    wrap.append(row);
  });
  box.append(wrap);
}
