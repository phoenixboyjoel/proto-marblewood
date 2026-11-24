import type { CourseData } from './core/course-data.ts';

/**
 * The courses saved from the editor (courses/NAME.json), by name, as they were when this was
 * built. It is how a build has them at all: the editor and the dev Stage read the files
 * themselves, through the dev server. Vite only; nothing the Node tools run imports this.
 */
const files = import.meta.glob<CourseData>('../courses/*.json', { eager: true, import: 'default' });

export const SAVED: Record<string, CourseData> = Object.fromEntries(Object.entries(files).map(([path, data]) => [path.slice(path.lastIndexOf('/') + 1, -'.json'.length), data]));
