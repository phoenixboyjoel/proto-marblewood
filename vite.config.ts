import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const COURSES = fileURLToPath(new URL('./courses/', import.meta.url));
/** Lowercase-kebab, and never a name Windows reserves: a file called nul or con cannot be removed again. */
const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/;

/**
 * The dev server reads and writes courses/NAME.json for the editor (edit.html):
 * GET /__courses lists them, GET /__courses/NAME reads one, PUT /__courses/NAME saves one.
 * Not in a build: the editor is a dev tool.
 */
const courseFiles = (): Plugin => ({
  name: 'course-files',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__courses', (req, res) => {
      const send = (status: number, body: unknown): void => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json');
        res.end(typeof body === 'string' ? body : JSON.stringify(body));
      };
      const name = decodeURIComponent((req.url ?? '/').split('?')[0].slice(1));
      if (req.method === 'GET' && name === '') {
        try {
          return send(200, readdirSync(COURSES).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort());
        } catch {
          return send(200, []);
        }
      }
      if (!NAME.test(name) || RESERVED.test(name)) return send(400, { error: 'A course name is lowercase letters, digits and dashes, 40 at most' });
      const file = `${COURSES}${name}.json`;
      if (req.method === 'GET') {
        try {
          return send(200, readFileSync(file, 'utf8'));
        } catch {
          return send(404, { error: `There is no courses/${name}.json` });
        }
      }
      if (req.method !== 'PUT') return send(405, { error: 'GET or PUT' });
      // Only a page this server served may write. A PUT from any other site also fails its preflight.
      if (req.headers.origin !== `http://${req.headers.host}`) return send(403, { error: 'Not from this server' });
      let body = '';
      req.on('data', (chunk: Buffer) => {
        body += chunk.toString('utf8');
        if (body.length > 200_000) req.destroy();
      });
      req.on('end', () => {
        try {
          const data = JSON.parse(body) as { pieces?: unknown };
          if (!Array.isArray(data.pieces)) throw new Error('not a course');
          mkdirSync(COURSES, { recursive: true });
          writeFileSync(file, body.endsWith('\n') ? body : `${body}\n`);
          send(200, { saved: `courses/${name}.json` });
        } catch (error) {
          send(400, { error: String(error) });
        }
      });
    });
  },
});

export default defineConfig({
  // Relative, so the built files work from any folder of any host, not only from its root.
  base: './',
  server: { port: 5192, strictPort: true, host: 'localhost' },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  worker: { format: 'es' },
  plugins: [courseFiles()],
});
