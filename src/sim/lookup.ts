import { AQ_ANIMALS, AQ_PLANTS } from '../data/aquarium';
import { GARDEN_PLANTS } from '../data/garden';
import { PASTURE_ANIMALS } from '../data/pasture';
import { byId } from './util';

export const AQ_A = byId(AQ_ANIMALS),
  AQ_P = byId(AQ_PLANTS),
  GP = byId(GARDEN_PLANTS);
export const PA = byId(PASTURE_ANIMALS);
