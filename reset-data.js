// reset-data.js: deletes the data the app has written, so the next start begins from the seed files.
// Stop the server first (Ctrl + C), then run "npm run reset".

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, 'data');
let removed = 0;

for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  if (name.endsWith('.seed.json')) continue;
  if (name.endsWith('.json') || name.endsWith('.tmp')) {
    fs.rmSync(path.join(dir, name));
    console.log(`removed data/${name}`);
    removed += 1;
  }
}

console.log(removed ? 'Done. Start the server again to load the seed data.' : 'Nothing to remove: the data is already fresh.');
