// Usage: ORD=http://<your-ord-host> node render_thumbs.mjs [first] [last]
// Needs an ord server with recursion (/content, /r/sat). Skips thumbnails that already exist.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORD = process.env.ORD;
if (!ORD) throw new Error('set ORD to an ord server base URL');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'collection');
const outDir = join(root, 'thumbs');
mkdirSync(outDir, { recursive: true });

const { items } = JSON.parse(readFileSync(join(root, 'data', 'witches.json'), 'utf8'));
const first = Number(process.argv[2] ?? 1);
const last = Number(process.argv[3] ?? items.length);
const queue = items.filter(([n]) => n >= first && n <= last && !existsSync(join(outDir, `${n}.webp`)));
console.log(`${queue.length} to render`);

const browser = await chromium.launch();
const failed = [];

async function worker() {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  while (queue.length) {
    const [n, id] = queue.shift();
    const png = join(outDir, `${n}.png`);
    try {
      await page.goto(`${ORD}/content/${id}`, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: png });
      execFileSync('cwebp', ['-quiet', '-q', '85', '-resize', '320', '320', png, '-o', join(outDir, `${n}.webp`)]);
      process.stdout.write(`${n} `);
    } catch (e) {
      failed.push(n);
      console.error(`\n${n} failed: ${e.message.split('\n')[0]}`);
    } finally {
      rmSync(png, { force: true });
    }
  }
  await page.close();
}

await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
console.log(`\ndone, ${failed.length} failed${failed.length ? ': ' + failed.join(' ') : ''}`);
