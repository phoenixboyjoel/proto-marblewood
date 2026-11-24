/**
 * One page, two things. With a scenario, a course or a format in the address it is the Stage,
 * for OBS, with nothing to click. With none of them it is the front page, where a visitor picks
 * what to race. Each is loaded only when it is the one wanted.
 */
const params = new URLSearchParams(location.search);
if (params.has('scenario') || params.has('course') || params.has('format')) await import('./main.ts');
else await import('./front.ts');

export {};
