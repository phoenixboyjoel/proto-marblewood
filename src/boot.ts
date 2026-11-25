/**
 * One page, four things. With a scenario, a course or a format in the address it is the Stage,
 * for OBS, with nothing to click. With ?deck it is the Deck, where a streamer runs a Stage.
 * With ?marble it is the Your marble page, where a visitor chooses what their marble looks like.
 * With none of them it is the front page, where a visitor picks what to race. Each is loaded
 * only when it is the one wanted.
 */
const params = new URLSearchParams(location.search);
if (params.has('deck')) await import('./deck.ts');
else if (params.has('scenario') || params.has('course') || params.has('format')) await import('./main.ts');
else if (params.has('marble')) await import('./marble.ts');
else await import('./front.ts');

export {};
