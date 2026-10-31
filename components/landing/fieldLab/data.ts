/**
 * The age histogram as the lab's shaders read it. Development only.
 */
import { smoothAgeHistogram } from "../fieldPoints";

const DAYS = 60;

/**
 * `hist`: 60 values, each day's count over the busiest day's (all 1 without a
 * histogram). `week`: 7 values, the board's weekly rhythm: the mean of a day's
 * count over its 7 day smoothed count, for the days with the same weekday
 * (about 1 on weekdays, low on weekends; all 1 without a histogram).
 */
export function labHistogram(raw?: number[]): { hist: number[]; week: number[] } {
  const hist = new Array<number>(DAYS).fill(1);
  const week = new Array<number>(7).fill(1);
  if (!raw || raw.length === 0) return { hist, week };

  const counts = Array.from({ length: DAYS }, (_, day) => Math.max(0, raw[day] ?? 0));
  const busiest = Math.max(...counts);
  if (busiest <= 0) return { hist, week };
  for (let day = 0; day < DAYS; day += 1) hist[day] = counts[day] / busiest;

  const smoothed = smoothAgeHistogram(raw);
  for (let k = 0; k < 7; k += 1) {
    let sum = 0;
    let used = 0;
    for (let day = k; day < raw.length; day += 7) {
      if (smoothed[day] > 0) {
        sum += raw[day] / smoothed[day];
        used += 1;
      }
    }
    if (used > 0) week[k] = sum / used;
  }
  return { hist, week };
}
