# Issues

From the audit of 2026-11-25. Tick an item only when a test or a check in the running page shows it fixed.

## Aquarium
- [x] A1 Nitrite and nitrate yields ignore molecular weight (1 mg ammonia gives 1.3 mg nitrate; it should be about 3.6)
- [x] A2 Filter bacteria grow far past their food supply, so cycling and filter accidents hardly matter
- [x] A3 Nitrate stays under 17 mg/L in every preset, even with no water changes
- [x] A4 Feeding barely drops after fish die, so a crowded tank goes extinct instead of recovering
- [x] A5 Toxic ammonia note says 1% and 15%; the formula gives 0.6% and 12.5%
- [x] A6 Room is 20 °C in the engine and 21 °C in the bill
- [ ] A7 A big goldfish's waste is set at 15 tetras; mass scaling suggests far more (needs a source)

## Garden
- [x] G1 Climate rain multiplier is never used; hot arid gets as much rain as warm humid
- [x] G2 Weeding hardly changes the harvest
- [ ] G3 Mediterranean herbs yield almost nothing even in a dry bed (needs field data)
- [ ] G4 One season only: no soil depletion, rotation or perennial payback

## Pasture
- [x] P1 Chicks lay eggs the week they hatch
- [x] P2 Hens lay about 133 eggs a year; honey is about 7 kg a hive
- [x] P3 Zero rain scores better than normal rain for sheep (bought hay hides it)
- [x] P4 Rotation does nothing for sheep worms
- [x] P5 Rabbits and surplus birds cannot be sold or eaten
- [x] P6 Sows never farrow
- [x] P7 Dairy animals eat no grain
- [x] P8 A 52-week run has 53 weeks
- [ ] P9 Breeding stock never ages (cull value and replacement are now in the wear cost, off by default)

## Money
- [x] M1 Prices hard-coded and out of date, some inside sentences
- [x] M2 One-number price baseline, full price list, inflation setting
- [x] M3 Spare hay is free money: no mowing or baling cost
- [x] M4 All milk is valued at shop price however much there is
- [x] M5 Quail eggs sell at hen-egg prices
- [x] M6 Missing costs: bins, traps, bait, bedding, farrier, butchering, pet food, dog and cat care, hive care
- [x] M7 Setup cost and payback are tucked away
- [x] M8 Money chart and bill disagree
- [x] M9 Labor, land, and wear and tear are not available even as options
- [x] M10 No break-even answer

## Verdict and learning
- [x] V1 Empty systems score as stable
- [x] V2 20% of the score is a checklist of settings
- [x] V3 One random run looks like the truth
- [x] V4 No side-by-side comparison
- [ ] V5 Runs stop at one year (pasture now runs six years and the tank three; the garden still runs one season, see G4)
- [ ] V6 The three systems never connect: add a fourth, unified mode

## Design
- [ ] D1 Light-theme small text is below 4.5:1 contrast (darkened; needs a re-measure)
- [x] D2 Too many controls and charts for a beginner
- [x] D3 Soil moisture above 100% shows a warning dot labelled "fine"
- [x] D4 Preset menu shows "Choose a preset…" with one loaded

## Code
- [x] C1 No tests in the repo
- [x] C2 Very long lines (up to 1,614 characters)
- [ ] C3 Model numbers have no sources beside them
- [ ] C4 Most prices in the full list are unchecked estimates (marked "est.")
- [ ] C5 Interface has no automated tests
- [x] C6 Two pasture tips checked a setting that no longer existed, so they never showed
- [ ] C7 The scene and page modules use `any` for most three.js and DOM values
- [ ] C8 The engine functions are several hundred lines each; split them by idea
