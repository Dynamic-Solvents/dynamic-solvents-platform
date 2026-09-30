# Website media delivery — 9 September 2026

Eighteen approved image masters are catalogued; two non-production v2 branding iterations are also retained in `output/media/masters/` but are not used or exported. Sixteen website stills are installed as AVIF/WebP in `public/media/`; two end frames are production inputs. The genuine logo remains unchanged and is composed into `public/media/social-sharing.png` at 1200 × 630 and onto the cab doors in the branded regional-road stills; the containers remain unbranded. Built-in generation was used; exact model/version is not exposed, so Images 2.5 and Sunburst are unverified.

| Order | Asset | Master composition | Branding |
| --- | --- | --- | --- |
| 01 | Port hero keyframe | 16:9 landscape | Unbranded |
| 02 | Hero documentary film | Approved eight-second film, 1080p/24fps | Unbranded |
| 03 | Mobile hero | Purpose-composed 9:16 still | Unbranded |
| 04 | Story: truck at dawn/night | 4:5 portrait | Unbranded |
| 05 | Story: cargo vessel overhead | 3:2 landscape | Unbranded |
| 06 | Container service operation | 4:5 portrait | Unbranded |
| 07 | Bulk loading | 4:5 portrait, verified equipment/material | Unbranded |
| 08 | Reefer inspection | 4:5 portrait, correct components | Unbranded |
| 09 | Controlled seal/document inspection | 4:5 portrait, no invented placards | Unbranded |
| 10 | Road-freight aerial film | 16:9 landscape | Unbranded |
| 11 | Human operations/handover | 3:2 landscape | Unbranded |
| 12 | Compliance inspection | 3:2 landscape, approved procedure cues | No certification marks |
| 13 | Cape Town closing landscape | 16:9; original illustrative Table Bay view | Unbranded |
| 14 | Regional-road homepage hero | 16:9 coastal-mountain composition; illustrative South African scenery | Unbranded |
| 15 | Regional-road homepage hero, branded | 16:9; genuine supplied logo on cab side only | Container unbranded |
| 16 | Our-story truck, branded | 4:5 source; genuine supplied logo on cab door only | Container unbranded |
| 17 | Regional-road homepage hero, closer cab framing | 16:9; genuine supplied logo on visible cab door only | Container unbranded |

For each asset, retain prompt, model/version, reference rights, approval date, master dimensions and whether it is generated. Generated people must not be described as real employees. Logos are composited from the original if generated lettering is not exact. Strip unused audio from web derivatives; do not remove provenance metadata from retained masters. Export responsive AVIF/WebP stills and supported MP4/WebM video with static posters only after approval.

Production packet: [VIDEO-INSTRUCTIONS.md](VIDEO-INSTRUCTIONS.md). Four exact16:9 JPEGs are retained in `output/media/video-kit/`. The hero end frame was revised after user feedback to show changed human orientations and gestures. The user has now supplied and approved both finished clips; no further generation is required for this release.

See [asset record](generated-assets.json) for source filenames and briefs; `output/media/export-report.json` records dimensions. See [reusable prompt set](image-prompts.md). Wide generated masters are1672 × 941; JPEG frames have a tiny consistent crop to1664 × 936. No native4K claim is made.

The homepage hero uses the new static regional-road still in AVIF/WebP; the previous terminal clip is retained but no longer placed there. The separate regional-trade section integrates silent, play-once footage with static mobile (900px and below), reduced-motion, save-data and playback-error fallbacks. That road clip mounts only on entering view. Manual pause persists across scrolling; hidden/offscreen playback pauses. Its actual final-frame image holds the completed clip without looping.

## Approved video and image delivery

| Placement | Delivery file | Frames / frame rate | Duration | Bytes |
| --- | --- | --- | --- | --- |
| Homepage hero | `public/media/hero-regional-road-branded-v4.avif` + `.webp` | 1672 × 941 still | — | 120,300 / 210,270 |
| Our-story truck | `public/media/story-truck-branded-v3.avif` + `.webp` | 1122 × 1402 still | — | 96,137 / 169,774 |
| Regional trade | `public/media/regional-road-v1.mp4` | 222 / 30fps | 7.40s | 3,786,125 |
| Retained prior port hero | `public/media/hero-terminal-v1.mp4` | 192 / 24fps | 8.00s | 3,984,139 |

Both video files are 1920 × 1080 H.264/yuv420p, CRF23, slow preset, MP4 fast-start, with audio removed. No video frame was trimmed, retimed, or duplicated. Earlier Windows/browser metadata rounded the road clip to about 7.43 seconds; decoding confirms its visual stream has 222 frames (7.40 seconds). The original uploads remain untouched in Downloads: `Truck_passing_workers_at_terminal_202609092009.mp4` and `Video Project 4.mp4`.

First/last WebP images are named after each delivery file with `-first` and `-last` suffixes. They were extracted from decoded frames 0/191 and 0/221, respectively. Use a new filename version when replacing clips so cached visitors receive the update.

Validation: full decode of all 414 frames succeeded; no audio streams remain. Visual contact sheets across both clips were reviewed. Real-browser checks in `tests/media-browser-checks.mjs` cover complete playback, final holds, lazy loading, keyboard pause/resume, preserved user pause, offscreen/hidden pause, no video requests on mobile/reduced-motion/save-data, and autoplay/network-error fallback. Capture screenshots under ignored `output/playwright/`.

Dependency audit on 9 September: production dependency audit is clean; full audit reports 6 high and 4 moderate findings in existing development/build tooling. Read-only review found no `image-size` or `sharp` processing in the published worker path; the existing image optimizer uses Cloudflare Images. These unrelated tooling updates remain a separate maintenance item, not a claim of a fully clean audit. Preview forms, legal drafts and the inactive portal remain unchanged.

Cape Town composition was informed by the view across Table Bay from Bloubergstrand described by [Cape Town Tourism](https://www.capetown.travel/where-to-find-the-best-views-of-table-mountain-in-cape-town/) and cross-checked against image-search views. It is a synthetic interpretation, not a surveyed photographic record or copied tourism photograph.

Re-export using `scripts/export-media.mjs` with Sharp available through `MEDIA_SHARP_PATH` or installed locally. Workspace masters are canonical and are never overwritten by re-export; the generator directory is used only to bootstrap a missing master. Originals remain there as backups. Preserve `output/media/masters/` separately because the repository ignores output folders.
