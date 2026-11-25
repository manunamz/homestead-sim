function pKaNH3(T: number): number {
  return 0.09018 + 2729.92 / (T + 273.15);
}
export function freeAmmonia(total: number, ph: number, T: number): number {
  return total / (1 + Math.pow(10, pKaNH3(T) - ph));
}
