// One reward per response, group scaling and a sample standard deviation.
// This deliberately models only the aggregation boundary, not an optimizer step.
import { traces } from '../figures/traces.ts';

export const lastScores = [traces.grpo.values[3][0], 0, null] as const;
export function groupScale(last: typeof lastScores[number], omitMissing: boolean) {
  const scores = [...traces.grpo.values.slice(0, 3).map(row => row[0]), last];
  const valid = scores.filter((v): v is number => v !== null);
  const sample = omitMissing ? valid : scores.map(v => v ?? 0);
  const mean = sample.reduce((a, b) => a + b, 0) / sample.length;
  const sd = Math.sqrt(sample.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (sample.length - 1));
  const advantages = scores.map(r => r === null && omitMissing ? 0 : ((r ?? 0) - mean) / (sd + 1e-4));
  return { mean, n: sample.length, advantages };
}
