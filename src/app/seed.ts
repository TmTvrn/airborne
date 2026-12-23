/** Seeds for successive runs: `?seed=N` pins one, `?daily` shares one per UTC day, else random. */
export function createSeedProvider(params: URLSearchParams): () => number {
  const rawSeed = params.get('seed')?.trim();
  if (rawSeed !== undefined && /^-?\d+$/.test(rawSeed)) {
    const fixed = (Number(rawSeed) >>> 0) || 1;
    return () => fixed;
  }
  if (params.has('daily')) {
    const now = new Date();
    const daily = now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
    return () => daily;
  }
  let runCounter = 0;
  return () => ((Date.now() ^ (++runCounter * 2654435761)) >>> 0) || 1;
}
