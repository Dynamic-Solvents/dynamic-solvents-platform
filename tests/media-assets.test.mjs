import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";

const read = (name) => readFile(new URL(`../app/${name}`, import.meta.url), "utf8");

test("all public media exists in both delivery formats within size budgets", async () => {
  const manifest = JSON.parse(await readFile(new URL("../docs/media/generated-assets.json", import.meta.url), "utf8"));
  const names = manifest.assets.filter(asset => !asset.name.endsWith("-end")).map(asset => asset.name);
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

test("home places the commissioned media collection without provisional photographs", async () => {
  const home = await read("page.tsx");
  for (const name of ["hero-regional-road-branded-v4", "story-truck-branded-v3", "vessel-overhead", "service-container", "service-reefer", "service-bulk", "service-coordination", "human-handover", "compliance", "cape-town", "road-freight-start"]) {
    assert.ok(home.includes(name), `Missing placement for ${name}`);
  }
  assert.doesNotMatch(home, /hero-port-start|hero-port-mobile/);
  assert.doesNotMatch(home, /hero-port-truck\.png|container-yard\.png|compliance-dossier\.png/);
});

test("homepage uses optimized regional-road hero still while the remaining approved video stays gated", async () => {
  const home = await read("page.tsx");
  assert.match(home, /hero-regional-road-branded-v4\.avif/);
  assert.match(home, /hero-regional-road-branded-v4\.webp/);
  assert.match(home, /alt=""/);
  assert.doesNotMatch(home, /hero-terminal-v1/);
  assert.match(home, /image\/avif/);
  assert.doesNotMatch(home, /data-parallax/);
  assert.equal((home.match(/<BackgroundVideo/g) ?? []).length, 1);
  const player = await read("background-video.tsx");
  for (const contract of ["IntersectionObserver", "visibilitychange", "prefers-reduced-motion", "saveData", "onEnded", "onError", "playsInline", "muted", "preload=\"none\"", "aria-label", "Pause", "Resume"]) {
    assert.ok(player.includes(contract), `Missing playback contract: ${contract}`);
  }
  assert.doesNotMatch(player, /\bloop[ =]/);
  const css = await read("globals.css");
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /\.regional-hero \.hero-media img\{object-position:center 54%;transform:none\}/);
});

test("delivery videos and actual frame posters exist within web budgets", async () => {
  for (const clip of ["hero-terminal-v1", "regional-road-v1"]) {
    const video = await stat(new URL(`../public/media/${clip}.mp4`, import.meta.url));
    assert.ok(video.size > 100000 && video.size < 5000000);
    for (const frame of ["first", "last"]) {
      const poster = await stat(new URL(`../public/media/${clip}-${frame}.webp`, import.meta.url));
      assert.ok(poster.size > 1000 && poster.size < 650000);
    }
  }
});

test("supporting pages reuse approved illustrative assets and social metadata", async () => {
  assert.match(await read("about/page.tsx"), /human-handover\.webp/);
  assert.match(await read("safety-compliance/page.tsx"), /compliance\.webp/);
  assert.match(await read("layout.tsx"), /\/media\/social-sharing\.png/);
});
