import { renderConditions } from './conditions';
import { LS } from './dom';
import { state } from './state';

// simple view: the few settings that matter most
export const SIMPLE: Record<string, any> = {
    aquarium: ['volume', 'temp', 'filter', 'wc', 'feed', 'cycled'],
    garden: ['area', 'climate', 'rain', 'irrigation', 'compost', 'weeding'],
    pasture: ['area', 'climate', 'fence', 'shelter', 'feed', 'paddocks'],
  },
  SIMPLE_CHARTS: number = 4,
  SIMPLE_TILES: number = 8;
export function applySimple(): void {
  document.documentElement.toggleAttribute('data-simple', state.simple);
  document
    .querySelectorAll('#view-simple,#view-full')
    .forEach(b =>
      b.setAttribute('aria-pressed', String((b.id === 'view-simple') === state.simple)),
    );
}
export function setSimple(on: boolean): void {
  state.simple = on;
  LS.set('simple', on);
  applySimple();
  renderConditions();
}
