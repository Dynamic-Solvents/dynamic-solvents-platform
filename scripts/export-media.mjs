// Deterministic delivery exports; retained PNG masters are never rewritten.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const sharpModule = process.env.MEDIA_SHARP_PATH
  ? pathToFileURL(createRequire(import.meta.url).resolve(process.env.MEDIA_SHARP_PATH)).href
  : 'sharp';
const { default: sharp } = await import(sharpModule);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function main() {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'docs/media/generated-assets.json'), 'utf8'));
  const masters = path.join(root, 'output/media/masters');
  const web = path.join(root, 'public/media');
  const kit = path.join(root, 'output/media/video-kit');
  await Promise.all([masters, web, kit].map(p => fs.mkdir(p, {recursive:true})));
  const details = [];
  for (const asset of manifest.assets) {
    const master = path.join(masters, asset.name + '.png');
    // Workspace masters are canonical; generator cache is only a bootstrap source.
    try {
      await fs.access(master);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await fs.copyFile(path.join(manifest.sourceDirectory, asset.source), master);
    }
    const meta = await sharp(master).metadata();
    if (!asset.name.endsWith('-end')) {
      const width = asset.name === 'hero-port-mobile' ? 900 : Math.min(meta.width, 1672);
      await sharp(master).resize({width, withoutEnlargement:true}).webp({quality:82}).toFile(path.join(web, asset.name + '.webp'));
      await sharp(master).resize({width, withoutEnlargement:true}).avif({quality:55, effort:4}).toFile(path.join(web, asset.name + '.avif'));
    }
    if (['hero-port-start','hero-port-end','road-freight-start','road-freight-end'].includes(asset.name)) {
      // Source 1672x941 differs slightly from exact 16:9; same tiny crop on paired frames.
      await sharp(master).resize(1664,936,{fit:'cover'}).jpeg({quality:96, chromaSubsampling:'4:4:4'}).toFile(path.join(kit, asset.name + '-16x9.jpeg'));
    }
    details.push({name:asset.name,width:meta.width,height:meta.height,master:'output/media/masters/'+asset.name+'.png'});
  }
  const hero = await sharp(path.join(masters,'hero-port-start.png')).resize(1200,630,{fit:'cover'}).png().toBuffer();
  const logo = await sharp(path.join(root,'public/dynamic-solvents-logo.png')).resize({width:230}).png().toBuffer();
  const card = Buffer.from('<svg width="1200" height="630"><rect x="30" y="30" width="290" height="215" rx="12" fill="white" fill-opacity="0.96"/></svg>');
  await sharp(hero).composite([{input:card},{input:logo,left:60,top:54}]).png().toFile(path.join(web,'social-sharing.png'));
  await fs.writeFile(path.join(root,'output/media/export-report.json'),JSON.stringify(details,null,2));
  console.log(JSON.stringify(details,null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
