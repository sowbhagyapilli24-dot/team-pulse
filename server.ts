import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createStore, type MemberRecord, type MemberStatus } from './store.ts';

interface SeedMember {
  id: string;
  name: string;
  role: string;
  team: string;
  status: MemberStatus;
  note: string;
  minutesAgo: number;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const STATUSES: readonly MemberStatus[] = ['available', 'busy', 'away'];
const MAX_NOTE_LENGTH = 80;

const seedPath = path.join(__dirname, 'data', 'members.seed.json');
const rawSeed = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as SeedMember[];
const SEED: MemberRecord[] = rawSeed.map(({ minutesAgo, ...member }) => ({
  ...member,
  note: cleanText(member.note),
  updatedAt: new Date(Date.now() - minutesAgo * 60000).toISOString(),
}));
const TEAMS: string[] = [...new Set(SEED.map((m) => m.team))];

const membersStore = createStore<MemberRecord>(
  path.join(__dirname, 'data', 'members.json'),
  SEED
);

function cleanText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function isMemberStatus(value: unknown): value is MemberStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}

const byName = (a: MemberRecord, b: MemberRecord) => a.name.localeCompare(b.name);

// ------------------------------------------------------------------ Pure Node ZIP builder (no extra packages)
const ZIP_ALLOWLIST_FILES = [
  '.env.example',
  '.gitignore',
  'README.md',
  'check-api.mjs',
  'index.html',
  'metadata.json',
  'package.json',
  'reset-data.js',
  'server.ts',
  'store.ts',
  'tsconfig.json',
  'vite.config.ts',
  'data/members.seed.json',
] as const;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectProjectFiles(rootDir: string): Array<{ arcName: string; data: Buffer }> {
  const entries: Array<{ arcName: string; data: Buffer }> = [];
  const prefix = rootDir.endsWith(path.sep) ? rootDir : `${rootDir}${path.sep}`;

  for (const rel of ZIP_ALLOWLIST_FILES) {
    const resolved = path.resolve(rootDir, rel);
    if (!resolved.startsWith(prefix)) continue;
    if (fs.existsSync(resolved) && fs.lstatSync(resolved).isFile()) {
      entries.push({
        arcName: `team-pulse/${rel}`,
        data: fs.readFileSync(resolved),
      });
    }
  }

  const walkSrc = (dir: string): void => {
    if (!fs.existsSync(dir)) return;
    const names = fs.readdirSync(dir).sort();
    for (const name of names) {
      if (name.endsWith('.zip')) continue;
      const full = path.resolve(dir, name);
      if (!full.startsWith(prefix)) continue;
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        walkSrc(full);
      } else if (stat.isFile()) {
        const rel = path.relative(rootDir, full).split(path.sep).join('/');
        entries.push({
          arcName: `team-pulse/${rel}`,
          data: fs.readFileSync(full),
        });
      }
    }
  };

  walkSrc(path.join(rootDir, 'src'));
  return entries;
}

function buildZipBuffer(entries: Array<{ arcName: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.arcName, 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4);         // version needed
    localHeader.writeUInt16LE(0x0800, 6);     // UTF-8 flag
    localHeader.writeUInt16LE(8, 8);          // deflate method
    localHeader.writeUInt16LE(0, 10);         // mod time
    localHeader.writeUInt16LE(0x5421, 12);    // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4);         // version made by
    centralHeader.writeUInt16LE(20, 6);         // version needed
    centralHeader.writeUInt16LE(0x0800, 8);     // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10);         // deflate method
    centralHeader.writeUInt16LE(0, 12);         // mod time
    centralHeader.writeUInt16LE(0x5421, 14);    // mod date
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

// ------------------------------------------------------------------ Live updates (Server-Sent Events)
const clients = new Set<Response>();

function broadcast(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

// Keep idle SSE connections open through reverse proxies.
setInterval(() => {
  for (const res of clients) {
    try {
      res.write(': still here\n\n');
    } catch {
      clients.delete(res);
    }
  }
}, 25000).unref();

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '10kb' }));

  // GET /api/events: live Server-Sent Events stream.
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write('retry: 3000\n\n');

    clients.add(res);
    res.on('close', () => {
      clients.delete(res);
    });
  });

  // GET /api/members?status=busy&team=Design: team list sorted A-Z.
  app.get('/api/members', (req: Request, res: Response) => {
    const rawStatus = req.query.status;
    const rawTeam = req.query.team;

    let statusFilter: MemberStatus | undefined;
    let teamFilter: string | undefined;

    if (rawStatus !== undefined && rawStatus !== '') {
      if (typeof rawStatus !== 'string' || !isMemberStatus(rawStatus)) {
        res.status(400).json({
          error: `Unknown status. Choose one of: ${STATUSES.join(', ')}.`,
        });
        return;
      }
      statusFilter = rawStatus;
    }

    if (rawTeam !== undefined && rawTeam !== '') {
      if (typeof rawTeam !== 'string' || !TEAMS.includes(rawTeam)) {
        res.status(400).json({
          error: `Unknown team. Choose one of: ${TEAMS.join(', ')}.`,
        });
        return;
      }
      teamFilter = rawTeam;
    }

    let list = membersStore.all();
    if (statusFilter) {
      list = list.filter((m) => m.status === statusFilter);
    }
    if (teamFilter) {
      list = list.filter((m) => m.team === teamFilter);
    }

    res.json(list.sort(byName));
  });

  // PATCH /api/members/:id/status: validate, persist, and broadcast one member update.
  app.patch('/api/members/:id/status', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const status = body.status;

    if (!isMemberStatus(status)) {
      res.status(400).json({
        error: `Invalid status. Choose one of: ${STATUSES.join(', ')}.`,
      });
      return;
    }

    if (body.note !== undefined && typeof body.note !== 'string') {
      res.status(400).json({
        error: 'Note must be plain text.',
      });
      return;
    }

    const note = cleanText(body.note);
    if (note.length > MAX_NOTE_LENGTH) {
      res.status(400).json({
        error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer.`,
      });
      return;
    }

    const memberId = String(req.params.id ?? '');
    const list = membersStore.all();
    const index = list.findIndex((m) => m.id === memberId);
    if (index === -1) {
      res.status(404).json({
        error: 'Team member not found.',
      });
      return;
    }

    const updated: MemberRecord = {
      ...list[index],
      status,
      note,
      updatedAt: new Date().toISOString(),
    };

    list[index] = updated;
    membersStore.save(list);
    broadcast('status', updated);

    res.status(200).json(updated);
  });

  // GET /api/summary: counts by status overall and per team in TEAMS order.
  app.get('/api/summary', (_req: Request, res: Response) => {
    const list = membersStore.all();
    const available = list.filter((m) => m.status === 'available').length;
    const busy = list.filter((m) => m.status === 'busy').length;
    const away = list.filter((m) => m.status === 'away').length;

    const teams = TEAMS.map((team) => {
      const teamMembers = list.filter((m) => m.team === team);
      return {
        team,
        available: teamMembers.filter((m) => m.status === 'available').length,
        total: teamMembers.length,
      };
    });

    res.json({
      total: list.length,
      available,
      busy,
      away,
      teams,
    });
  });

  // Download a clean standalone ZIP archive of the project source files.
  const sendProjectZip = (_req: Request, res: Response) => {
    const entries = collectProjectFiles(__dirname);
    const zipBuffer = buildZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="team-pulse-task5.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.status(200).send(zipBuffer);
  };

  app.get('/api/download-zip', sendProjectZip);
  app.get('/download/team-pulse-task5.zip', sendProjectZip);

  // Unknown API route handler (always JSON 404).
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'There is no API route at this address.' });
  });

  // Serve Vite middleware in development, static built files in production.
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Global JSON error handler.
  app.use((err: Error & { status?: number; statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) {
      console.error(err);
    }
    res.status(status).json({
      error: status >= 500 ? 'Something went wrong on the server.' : err.message,
    });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Team Pulse is running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Team Pulse server:', err);
  process.exit(1);
});
