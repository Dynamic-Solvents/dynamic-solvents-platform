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
  for (const name of ["hero-regional-road-branded-v4", "story-truck-branded-v3", "vessel-overhead", "SVC-01-3x2", "SVC-03-3x2", "SVC-02-3x2", "SVC-04-3x2", "human-handover", "compliance", "cape-town", "road-freight-start"]) {
    assert.ok(home.includes(name), `Missing placement for ${name}`);
  }
  assert.doesNotMatch(home, /hero-port-start|hero-port-mobile/);
  assert.doesNotMatch(home, /hero-port-truck\.png|container-yard\.png|compliance-dossier\.png/);
});

test("homepage uses optimized regional-road hero still while the remaining approved video stays gated", async () => {
  const home = await read("page.tsx");
  assert.match(home, /hero-regional-road-branded-v4/);
  assert.match(home, /<Picture hero asset=/);
  assert.match(home, /HOME-02-9x16/);
  assert.doesNotMatch(home, /hero-terminal-v1/);
  const pictures = await read("site-image.tsx");
  assert.match(pictures, /type="image\/avif"/);
  assert.match(pictures, /type="image\/webp"/);
  assert.match(pictures, /fetchPriority=\{hero \? "high"/);
  assert.doesNotMatch(home, /data-parallax/);
  assert.equal((home.match(/<BackgroundVideo/g) ?? []).length, 1);
  const player = await read("background-video.tsx");
  // Click-to-play: nothing video-related is requested until the visitor presses Play.
  for (const contract of ["IntersectionObserver", "visibilitychange", "onEnded", "onError", "playsInline", "muted", "aria-label", "Play", "Pause", "Resume", "Replay", "requested && !failed"]) {
    assert.ok(player.includes(contract), `Missing playback contract: ${contract}`);
  }
  assert.doesNotMatch(player, /\bloop[ =]/);
  assert.doesNotMatch(player, /poster=|-first\.webp|-last\.webp/);
  const css = await read("globals.css");
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /\.td-hero-photo \.td-picture img\{object-position:50% 75%\}/);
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
  assert.match(await read("about/page.tsx"), /story-truck-branded-v3/);
  assert.match(await read("safety-compliance/page.tsx"), /path: "\/media\/compliance"/);
  assert.match(await read("layout.tsx"), /\/media\/social-sharing\.png/);
});

test("lightweight logo and Services phone variants stay within asset budgets", async () => {
  for (const [path, budget] of [
    ["dynamic-solvents-logo.webp", 20_000],
    ["dynamic-solvents-icon.png", 5_000],
    ["media/hero-regional-road-phone-640w.avif", 30_000],
    ["media/hero-regional-road-phone-640w.webp", 50_000],
    ["media/hero-regional-road-phone.avif", 65_000],
    ["media/hero-regional-road-phone.webp", 120_000],
  ]) {
    const { size } = await stat(new URL(`../public/${path}`, import.meta.url));
    assert.ok(size > 1_000 && size <= budget, `${path}: ${size} bytes`);
  }
});
