# References

Sources used, or lined up, for Homestead Sim's models and simulations.

## Procedural 3D assets

- **threejs-procedural-animals** — https://github.com/majidmanzarpour/threejs-procedural-animals (MIT, © 2026 Majid Manzarpour)
  24 animals generated at runtime: SDF-sculpted bodies, dual-quaternion skinning, GPU fur and feathers, IK gaits and actions. The species include cow, sheep, goat, horse, pig, chicken, rabbit, dog and cat, plus the predators wolf, fox, bear and eagle.
  - Needs three.js r160 or later; Homestead Sim runs r128.
  - Not published on npm yet.
  - Builds take 0.4–6 s each, so the library runs them in workers or bakes them ahead of time.
  - Live showcase: https://majidmanzarpour.github.io/threejs-procedural-animals/
  - **Used here as a technique reference (2026-11-21).** Homestead Sim does not load the library. It reimplements the library's core idea on r128 (see `sculptMesh` and `surfaceNets` in index.html): each farm animal is sculpted from smoothly unioned SDF ellipsoids and capsules, meshed with surface nets, skinned by bone proximity, and painted with per-vertex breed coats. The library also has swimmers (trout, goldfish, clownfish, bluegill) that could serve as a reference for the aquarium fish.
- **SeedThree** — https://github.com/SkyeShark/SeedThree (MIT, © 2026 SkyeShark)
  Procedural trees and desert plants: a Weber–Penn model for broadleaves and conifers, and an L-system for succulents. It renders with WebGPU on three.js r184 and uses generated texture cards. It is a reference for:
  - the trees around the garden and pasture
  - foliage cards with backlit translucency
  - dome-normal canopy shading
  - per-instance wind
  - impostor LODs

  It does not include vegetables or aquarium plants.
  - **Used here as a technique reference (2026-11-21).** The garden and aquarium plants take four of its foliage ideas, reimplemented on r128:
    - alpha-cut leaf cards with a silhouette per crop (`LEAF_SHAPE`, `leafTexture`)
    - dome normals with inner-canopy shading (`domeNormals`)
    - sun-aware backlit translucency scaled by a random thickness per leaf (`foliageMat`)
    - per-leaf colour jitter

## Animation and rendering techniques

- GPU Gems 3, ch. 16: vegetation procedural animation and shading (two-level wind sway, leaf translucency) — https://developer.nvidia.com/gpugems/GPUGems3/gpugems3_ch16.html
- The Algorithmic Beauty of Plants, ch. 4 (phyllotaxis, golden angle) — https://www.algorithmicbotany.org/papers/abop/abop-ch4.pdf
- Tomato sympodial branching — https://labs.plb.ucdavis.edu/rost/tomato/Stems/Branching.html
- Fish vertex animation (head-to-tail wave envelope) — https://docs.godotengine.org/en/3.5/tutorials/performance/vertex_animation/animating_thousands_of_fish.html
- Bainbridge 1958, tail-beat frequency against swimming speed — https://www.umesc.usgs.gov/data_library/fisheries/fish_passage/bainbridge.html
- Burst-and-coast swimming in *H. rhodostomus* — https://arxiv.org/pdf/1703.03801
- Zebrafish schooling against shoaling — https://pmc.ncbi.nlm.nih.gov/articles/PMC5541530
- Cattle gait and lameness (head bob) — https://open.lib.umn.edu/largeanimalsurgery/chapter/bovine-orthopedics
- Rumination rates — https://www.dairyherd.com/news/understanding-rumination-and-technologies-monitor-cow-behavior
- Quadruped walking footfall sequence — https://pub.epsilon.slu.se/id/document/20377394

## Rodents and barn cats (pasture)

- Oklahoma State Extension, rodent control in the poultry house (feed eaten per rat, chicks and eggs) — https://extension.okstate.edu/fact-sheets/rodent-control-in-the-poultry-house
- University of Maryland Extension, rodent control on small poultry farms (lidded metal storage) — https://extension.umd.edu/resource/rodent-control-small-poultry-farms-1
- Elton 1953, as discussed in: working cats on Australian dairy farms, critique and reply (cats hold cleared buildings, no evidence they end a large infestation) — https://www.mdpi.com/2076-2615/16/3/417 and https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12897371/
- Virginia Tech, The Truth about Cats and Hog Farms — https://www.sites.ext.vt.edu/newsletter-archive/livestock/aps-04_08/aps-361.html
- VCA, anticoagulant rodenticide poisoning in cats (secondary poisoning on farms) — https://vcahospitals.com/know-your-pet/rodenticide-warfarin-poisoning-in-cats
- The population index, catch rates, egg-loss and poisoning odds are tuned for play, not taken from a study.
