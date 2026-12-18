/**
 * Suspense, as the regatta report and the story report measure it: how far a viewer's belief in
 * who wins moves each second. Shared, so a boat race and a marble race are measured alike.
 */

/** The standard normal's cumulative share, after Abramowitz and Stegun 7.1.26. */
function phi(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const k = 1 / (1 + 0.3275911 * z);
  const erf = 1 - ((((1.061405429 * k - 1.453152027) * k + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-z * z);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/**
 * How far belief in who wins moves each second, on average over the race and over its last third:
 * the square root of the summed squares of each boat's change in its chance of winning. A boat's
 * chance is that of ending ahead of every other, each pair's gap at the end being where it is now
 * plus a wander as wide as the race's own seconds show (the spread of a second's progress across
 * the fleet, grown with the square root of the seconds the leader has still to go).
 */
export function beliefMoves(progress: Float64Array[], length: number): [number, number] {
  if (progress.length < 3) return [0, 0];
  const boats = progress[0].length;
  // How much a second's progress differs from boat to boat, across the race.
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let s = 1; s < progress.length; s++) {
    for (let i = 0; i < boats; i++) {
      const d = progress[s][i] - progress[s - 1][i];
      sum += d;
      sumSq += d * d;
      count++;
    }
  }
  const mean = sum / count;
  const spread = Math.sqrt(Math.max(1e-9, sumSq / count - mean * mean));
  const beliefs = progress.map((made) => {
    let lead = 0;
    for (const m of made) lead = Math.max(lead, m);
    const togo = Math.max(1, (length - lead) / Math.max(1e-6, mean));
    const width = spread * Math.sqrt(2 * togo);
    // Only those within reach count: past four widths behind, a boat's chance is nothing.
    const near = [...made.keys()].filter((i) => lead - made[i] < 4 * width);
    const chance = new Float64Array(boats);
    let total = 0;
    for (const i of near) {
      let p = 1;
      for (const j of near) if (j !== i) p *= phi((made[i] - made[j]) / width);
      chance[i] = p;
      total += p;
    }
    for (const i of near) chance[i] /= total;
    return chance;
  });
  const moves: number[] = [];
  for (let s = 1; s < beliefs.length; s++) {
    let m = 0;
    for (let i = 0; i < boats; i++) m += (beliefs[s][i] - beliefs[s - 1][i]) ** 2;
    moves.push(Math.sqrt(m));
  }
  const avg = (xs: number[]): number => Math.round((xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)) * 10000) / 10000;
  return [avg(moves), avg(moves.slice(Math.floor((moves.length * 2) / 3)))];
}
