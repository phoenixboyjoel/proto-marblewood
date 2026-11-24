import { readFileSync } from 'node:fs';
import { buildCourseData, courseProblems, type CourseData } from '../src/core/course-data.ts';
import type { Track } from '../src/core/track.ts';

/** Build courses/NAME.json, a course saved from the editor. Says what is wrong with it and stops if it cannot be built. */
export function courseTrack(name: string): Track {
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(name)) throw new Error(`${name} is not a course name`);
  const data: unknown = JSON.parse(readFileSync(new URL(`../courses/${name}.json`, import.meta.url), 'utf8'));
  const problems = courseProblems(data);
  if (problems.length > 0) {
    for (const problem of problems) console.log(`COURSE  ${problem}`);
    throw new Error(`courses/${name}.json cannot be built`);
  }
  return buildCourseData(data as CourseData);
}
