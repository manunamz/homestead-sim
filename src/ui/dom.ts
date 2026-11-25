import type { CondDef } from '../sim/types';

export const $ = (s: string): any => document.querySelector(s);
export const el = (tag: string, attrs: Record<string, any> = {}, ...kids: any[]): any => {
  const e: any = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  kids.flat().forEach(k => {
    if (k == null) return;
    e.append(k.nodeType ? k : document.createTextNode(String(k)));
  });
  return e;
};
export const SERIES: string[] = ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--s8'];
export const css = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const fmt = (v: any, d: number = 1): string =>
  Number(v).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const defaults = (defs: CondDef[]): Record<string, any> => Object.fromEntries(defs.map(d => [d.id, d.def]));

// money settings
export const LS: any = {
  get(k: string, d: any): any {
    try {
      const v: string | null = localStorage.getItem('hs.' + k);
      return v == null ? d : JSON.parse(v);
    } catch (err) {
      console.warn(`could not read the saved ${k} setting`, err);
      return d;
    }
  },
  set(k: string, v: any): void {
    try {
      localStorage.setItem('hs.' + k, JSON.stringify(v));
    } catch (err) {
      console.warn(`could not save the ${k} setting`, err);
    }
  },
};
