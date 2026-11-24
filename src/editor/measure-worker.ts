/// <reference lib="webworker" />
import { buildCourseData, type CourseData } from '../core/course-data.ts';
import { measureRace, type RaceMeasure } from '../core/measure.ts';
import { loadRapier } from '../core/world.ts';

/**
 * The editor's Measure: races a course flat out, with nothing drawn, and sends back the numbers
 * for each race as it ends. The seeds are the race report's (report-0, report-1, ...) and the
 * engine is the one the tools use, so the numbers are the ones `npm run race` would print.
 * Stopping it is ending the worker.
 */
export interface MeasureStart {
  course: CourseData;
  count: number;
  races: number;
  /** Give up on a race after this many simulated seconds. */
  cap: number;
}

export type MeasureMessage =
  | { type: 'progress'; run: number; seconds: number; home: number }
  | { type: 'race'; run: number; measure: RaceMeasure }
  | { type: 'done' }
  | { type: 'failed'; why: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const send = (message: MeasureMessage): void => ctx.postMessage(message);

ctx.onmessage = async (event: MessageEvent<MeasureStart>) => {
  const { course, count, races, cap } = event.data;
  try {
    const R = await loadRapier('simd');
    const track = buildCourseData(course);
    for (let run = 0; run < races; run++) {
      const measure = measureRace(R, track, { count, seed: `report-${run}`, cap, onProgress: (seconds, home) => send({ type: 'progress', run, seconds, home }) });
      send({ type: 'race', run, measure });
    }
    send({ type: 'done' });
  } catch (error) {
    send({ type: 'failed', why: error instanceof Error ? error.message : String(error) });
  }
};
