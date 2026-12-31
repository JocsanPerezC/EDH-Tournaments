/** Azar que se puede repetir: la misma semilla da siempre lo mismo. */
const random = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export const shuffled = <T>(items: T[], seed: number) => {
  const output = [...items];
  const rnd = random(seed);
  for (let i = output.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [output[i], output[j]] = [output[j], output[i]];
  }
  return output;
};
