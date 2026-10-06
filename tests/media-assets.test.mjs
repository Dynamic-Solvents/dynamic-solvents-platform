import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

const designRoot = new URL("../docs/design/public-site-2026-10-01/", import.meta.url);
const readApp = (path) => readFile(new URL(`../app/${path}`, import.meta.url), "utf8");

test("the previous public media catalogue remains intact", async () => {
  const manifest = JSON.parse(await readFile(new URL("../docs/media/generated-assets.json", import.meta.url), "utf8"));
  const names = manifest.assets.filter((asset) => !asset.name.endsWith("-end")).map((asset) => asset.name);
  assert.equal(new Set(names).size, 16);
  for (const name of names) {
    for (const extension of ["webp", "avif"]) {
      const info = await stat(new URL(`../public/media/${name}.${extension}`, import.meta.url));
      assert.ok(info.size > 1000, `${name}.${extension} must contain image data`);
      assert.ok(info.size < 650000, `${name}.${extension} exceeds delivery budget`);
    }
  }
  const social = await readFile(new URL("../public/media/social-sharing.png", import.meta.url));
  assert.equal(social.readUInt32BE(16), 1200);
  assert.equal(social.readUInt32BE(20), 630);
});

test("the approved photo masters are unchanged and unique", async () => {
  const manifest = JSON.parse(await readFile(new URL("ASSET-MANIFEST.json", designRoot), "utf8"));
  const masters = manifest.assets.filter((asset) => asset.role === "master");
  assert.equal(manifest.assets.length, 20);
  assert.equal(masters.length, 19);
  assert.equal(new Set(masters.map((asset) => asset.sha256)).size, masters.length);
  assert.equal(new Set(masters.map((asset) => asset.key)).size, masters.length);

  for (const asset of manifest.assets) {
    const original = await readFile(new URL(asset.file, designRoot));
    const hash = createHash("sha256").update(original).digest("hex");
    assert.equal(hash, asset.sha256, `${asset.key} matches its approved SHA-256`);
  }
});

test("responsive AVIF and WebP exports use the approved native dimensions and owners", async () => {
  const manifest = JSON.parse(await readFile(new URL("ASSET-MANIFEST.json", designRoot), "utf8"));
  const mapSource = await readApp("public-site/asset-map.generated.ts");
  const mapJson = mapSource.match(/export const publicAssets = ([\s\S]*?) as const;/)?.[1];
  assert.ok(mapJson);
  const assetMap = JSON.parse(mapJson);
  assert.equal(Object.keys(assetMap).length, 20);

  for (const asset of manifest.assets) {
    const record = assetMap[asset.key];
    assert.ok(record, `Missing responsive map entry for ${asset.key}`);
    assert.equal(record.ownerRoute, asset.ownerRoute);
    assert.equal(record.width, asset.width);
    assert.equal(record.height, asset.height);
    assert.deepEqual(record.variants.map((variant) => variant.width), record.variants.map((variant) => variant.width).sort((a, b) => a - b));

    for (const variant of record.variants) {
      assert.ok(variant.width <= asset.width, `${asset.key} does not upscale beyond its original width`);
      for (const format of ["avif", "webp"]) {
        const source = variant[format];
        const filePath = new URL(`../public${source}`, import.meta.url);
        const info = await stat(filePath);
        const metadata = await sharp(filePath.pathname).metadata();
        assert.ok(info.size > 1000, `${source} contains an image`);
        assert.ok(info.size < 650000, `${source} stays within the delivery budget`);
        assert.equal(metadata.width, variant.width);
        assert.equal(metadata.height, variant.height);
      }
    }
  }
});

test("each truck image retains its approved branded scene and every route gets its own art", async () => {
  const manifest = JSON.parse(await readFile(new URL("ASSET-MANIFEST.json", designRoot), "utf8"));
  const mapSource = await readApp("public-site/asset-map.generated.ts");
  const mapJson = mapSource.match(/export const publicAssets = ([\s\S]*?) as const;/)?.[1];
  const assetMap = JSON.parse(mapJson);
  const publicPhoto = await readApp("public-site/PublicPhoto.tsx");
  const truckImages = Object.entries(assetMap).filter(([, asset]) => /truck|road|fleet/i.test(asset.alt));
  assert.ok(truckImages.length >= 5);
  for (const [key, asset] of truckImages) {
    const approved = manifest.assets.find((entry) => entry.key === key);
    assert.ok(approved);
    assert.match(asset.alt, /branded/i, `${key} identifies the branded vehicle scene`);
  }
  for (const [key, asset] of Object.entries(assetMap)) {
    const approved = manifest.assets.find((entry) => entry.key === key);
    assert.equal(asset.ownerRoute, approved.ownerRoute);
  }
  assert.match(publicPhoto, /record\.ownerRoute !== ownerRoute/);
  assert.match(publicPhoto, /type="image\/avif"/);
  assert.match(publicPhoto, /type="image\/webp"/);
  assert.match(publicPhoto, /media="\(max-width:599px\)"/);
  assert.match(await readApp("site-components.tsx"), /dynamic-solvents-logo\.png/);
});

test("legacy video assets remain available without being used by the new public home", async () => {
  for (const clip of ["hero-terminal-v1", "regional-road-v1"]) {
    const video = await stat(new URL(`../public/media/${clip}.mp4`, import.meta.url));
    assert.ok(video.size > 100000 && video.size < 5000000);
    for (const frame of ["first", "last"]) {
      const poster = await stat(new URL(`../public/media/${clip}-${frame}.webp`, import.meta.url));
      assert.ok(poster.size > 1000 && poster.size < 650000);
    }
  }
  const home = await readApp("page.tsx");
  assert.match(home, /PublicPage/);
  assert.doesNotMatch(home, /BackgroundVideo|hero-terminal-v1|regional-road-v1/);
  assert.match(await readApp("layout.tsx"), /\/media\/social-sharing\.png/);
});
