// Rebuilds the banner, the social preview and the table in profile/README.md from a checkout of stormixlabs/labs.
//   node scripts/sync.mjs <path to labs>
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { drawBench } from './bench.mjs';

if (!process.argv[2]) throw new Error('Usage: node scripts/sync.mjs <path to labs>');
const labs = resolve(process.argv[2]);
const root = resolve(import.meta.dirname, '..');

const { tools } = await import(pathToFileURL(join(labs, 'src/data/tools.ts')));
const rows = tools.map(({ symbol, name, summary, href, source }) => {
  if (!summary) throw new Error(`${name} has no summary in tools.ts`);
  const repo = source ?? href;
  const website = source ? ` [Website](${href})` : '';
  return `| **${symbol}** | [${repo.split('/').at(-1)}](${repo}) | ${summary}${website} |`;
});
const table = ['| | Project | What it does |', '| --- | --- | --- |', ...rows].join('\n');

const readme = join(root, 'profile/README.md');
const before = await readFile(readme, 'utf8');
const block = /(<!-- tools:start[^>]*-->)[\s\S]*?(<!-- tools:end -->)/;
if (!block.test(before)) throw new Error('profile/README.md has lost its tools markers');
await writeFile(readme, before.replace(block, (_, start, end) => `${start}\n\n${table}\n\n${end}`));

await copyFile(join(labs, 'public/social-preview.png'), join(root, 'brand/social-preview.png'));

const [width, height] = [2560, 640];
const frame = { width: 2560, height: 1280, channels: 4 };
const bench = await sharp(await drawBench(labs, frame.width, frame.height, 5), { raw: frame })
  .trim({ background: '#00000000', threshold: 0 })
  .resize({ width: 1230, height: 580, fit: 'inside' })
  .png()
  .toBuffer({ resolveWithObject: true });
await sharp({ create: { width, height, channels: 3, background: '#0b0d0e' } })
  .composite([
    { input: join(root, 'brand/banner-words.png'), left: 0, top: 0 },
    { input: bench.data, left: width - 60 - bench.info.width, top: Math.round((height - bench.info.height) / 2) },
  ])
  .png({ compressionLevel: 9 })
  .toFile(join(root, 'brand/readme-banner.png'));
