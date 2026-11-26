import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Copies the few pieces of the wooden UI pack that the Stage uses into public/ui/wood, which git
 * ignores. Run it once on a machine that has the pack: `npm run ui:wood`.
 *
 * The pack is Robert Brooks' "Wood theme game GUI", bought for the studio. Its licence allows it
 * in a game or a website and forbids passing the files on, so nothing of it is in this
 * repository: the zip is on the media drive with its licence (PROVENANCE.txt beside it), and a
 * page that finds no pieces shows the plain boxes of src/ui/ui.css instead.
 *
 * The pieces are copied as they are. How each is cut into corners and edges is in ui.css, by the
 * rules that use them.
 */
const ZIP = process.argv[2] ?? 'Q:/PFS-Media/source/_thirdparty/gamedeveloperstudio/wood_gui/wood_ui_itch.zip';
const OUT = fileURLToPath(new URL('../public/ui/wood/', import.meta.url));
const PIECES: Record<string, string> = {
  // A light plank with a dark edge: every panel's frame.
  panel: 'panels/light_wood/PNGS/panel_light_wood_small_rectangle.png',
  // A plank painted yellow: the signboard and the title card.
  sign: 'buttons/PNGS/long_wooden_button_yellow.png',
  // A short light plank: a button.
  button: 'buttons/PNGS/short_wooden_button_light_wood.png',
};

if (!existsSync(ZIP)) {
  console.error(`There is no ${ZIP}. Give the pack's zip as the first argument.`);
  process.exit(1);
}
// Windows' own tar reads a zip. Git's does not, so it is named in full.
const tar = process.env.SystemRoot ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
const scratch = mkdtempSync(join(tmpdir(), 'wood-ui-'));
try {
  execFileSync(tar, ['-xf', ZIP, '-C', scratch, ...Object.values(PIECES)]);
  mkdirSync(OUT, { recursive: true });
  for (const [name, inside] of Object.entries(PIECES)) copyFileSync(join(scratch, inside), join(OUT, `${name}.png`));
  // What a page looks for to know the pieces are here (src/ui/dom.ts).
  writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify({ pack: 'gamedeveloperstudio wood gui', pieces: Object.keys(PIECES) }, null, 2)}\n`);
  console.log(`${Object.keys(PIECES).length} pieces in public/ui/wood: ${Object.keys(PIECES).join(', ')}`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
