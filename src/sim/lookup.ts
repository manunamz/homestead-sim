import type { AqAnimal, AqPlant, GardenPlant, PastureAnimal } from './types';
import { AQ_ANIMALS, AQ_PLANTS } from '../data/aquarium';
import { GARDEN_PLANTS } from '../data/garden';
import { PASTURE_ANIMALS } from '../data/pasture';
import { byId } from './util';

export const AQ_A: Record<string, AqAnimal> = byId(AQ_ANIMALS),
  AQ_P: Record<string, AqPlant> = byId(AQ_PLANTS),
  GP: Record<string, GardenPlant> = byId(GARDEN_PLANTS);
export const PA: Record<string, PastureAnimal> = byId(PASTURE_ANIMALS);
