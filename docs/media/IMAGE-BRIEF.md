# Image brief v2 — Concept C + B website (for Codex / ChatGPT image generation)

Date: 4 December 2026. Owner: Gerrard. Status: **ready to generate**. Branch to work on: `media/image-set-v2` (from `main`).

This brief lists every image slot on the new public website, what goes in it, its exact ratios per screen size, and the prompt to use. Generate, export and commit the images as described in [Delivery](#delivery). Do **not** edit app code, CSS or page layouts — Claude places the images after review.

Visual map of all slots: canvas board **"Image map"** in the design artifact (owner's link). Existing rules still apply: [image-prompts.md](image-prompts.md), [production-manifest.md](production-manifest.md).

---

## 1. Why more images, and how many

The chosen design (D-032 revised) is **Concept C "Manifest"** — bold blue blocks, bento grid, wipe-reveal motion — **mixed with Concept B** so it reads like a normal, image-led website: full-width photo bands with slow zoom, dark navy photo sections and a scrolling photo strip.

Large freight and logistics sites (global forwarders and South African road hauliers alike) typically lead with real operations photography: a hero, a photo per service, people at work, and at least one wide atmospheric band per page. The current site has **16 stills**, reused across pages, and Industries, Careers, Resources and Login have none.

| | Now | After v2 |
| --- | --- | --- |
| Distinct stills on the site | 16 | **53** (13 kept + 40 new, 3 of them replacements) |
| Photos on the homepage | 9 | **22** (incl. 8 in the scrolling strip) |
| Public pages with no photo of their own | Industries, Careers, Resources, FAQs, Login | **none** (FAQs and legal pages share the Resources band) |

Generate in three priority tiers so the site can ship after tier 1.

| Tier | Slots | Count | Covers |
| --- | --- | --- | --- |
| **P1** | HOME-*, SVC-* | 17 | Homepage and Services |
| **P2** | IND-*, SAF-*, ABT-* | 15 | Industries, Safety & compliance, About |
| **P3** | CPR-*, CAR-*, RES-*, AUTH-* | 8 | Company profile, Careers, Resources, Login |

---

## 2. Ratios and sizes

Every slot names one **master ratio**. Generate the master, then export the crops listed for that slot. Keep the subject inside the **safe area** so every crop works.

| Code | Ratio | Master size (min) | Used for | Safe area |
| --- | --- | --- | --- | --- |
| `16x9` | 16:9 | 2400 × 1350 (accept 1672 × 941) | Page heroes, desktop | Subject in right 55 %; left 40 % calm for headline |
| `21x9` | 21:9 | crop of 16:9 master, 2400 × 1029 | Full-width photo bands (B element) | Subject in central 50 % of height |
| `9x16` | 9:16 | 1080 × 1920 (accept 900 × 1599) | Homepage hero on phones only, composed separately | Top 55 % calm sky for headline |
| `3x2` | 3:2 | 2100 × 1400 | Service articles, wide cards | **Dual-crop:** subject inside central 55 % width so a 4:5 crop also works |
| `4x5` | 4:5 | crop of 3:2, or 1200 × 1500 native | Bento cards, phones | — |
| `1x1` | 1:1 | 1200 × 1200 | Small bento tiles, detail shots | Subject centred |
| `og` | 1.91:1 | 1200 × 630 | Social sharing | Keep existing |

**Screen sizes** (what the site shows):

| Slot type | Desktop ≥ 1200 px | Tablet 768–1199 px | Phone ≤ 767 px |
| --- | --- | --- | --- |
| Page hero | 16:9 | 4:3 crop of 16:9 | 4:5 crop (homepage: own 9:16) |
| Photo band | 21:9 | 16:9 | 4:5 |
| Service / card | 3:2 or 4:5 by layout | 3:2 | 4:5 |
| Strip tile | 4:5 and 3:2 mixed, 360 px tall | 300 px tall | 240 px tall |

---

## 3. Shared prompt — prepend to every prompt below

```text
Use case: photorealistic documentary logistics photography for a South African freight company website. Premium editorial realism, natural light (dawn, overcast morning or blue-hour dusk as stated), cool palette that sits well next to sky blue #56AEFF and deep navy #0B2A4A: soft whites, mineral greys, steel blues, restrained warm materials, deep ink shadows. No dominant orange or yellow cast. South African setting: plausible ports (Cape Town, Durban style), depots, N-road highways, Karoo and coastal landscapes. Trucks are white cab-over or conventional South African-style tractors with plain unbranded cabs and plain grey, navy or white containers. People are illustrative, diverse South African workforce, correct PPE (hard hat, reflective vest, safety boots, gloves where handling), natural hands and anatomy, candid not posed, never looking at camera. Realistic machinery, wheels, twist-locks, corner castings, perspective and scale. No logos, brand names, readable text, number plates, UN numbers, certificates, watermarks, CGI sheen, miniature effect, lens flare, collage or split frame. One photograph.
```

**Branding rule:** never generate the Dynamic Solvents logo. Slots marked **logo** get the genuine logo composited on the cab door afterwards (existing process), so leave the door plain and visible.

---

## 4. Slot list

Status: **keep** = existing file stays, **replace** = new image takes over the slot, **new** = slot did not exist.

### Homepage (P1)

| ID | Section | Status | Master | Crops | Prompt |
| --- | --- | --- | --- | --- | --- |
| HOME-01 | Hero photo block | keep `hero-regional-road-branded-v4` | 16:9 | 3:2, 4:5 | — |
| HOME-02 | Hero on phones | **new** (logo) | 9:16 | — | Portrait recomposition of the coastal-mountain highway hero: complete white truck with plain cab door, lower third, travelling toward camera-right; mountains low on horizon; top 55 % pale dawn sky for headline. All wheels in frame and on road. |
| HOME-03 | Hero small tile | **new** | 1:1 | — | Container yard at dawn seen from a raised walkway: tidy rows of plain grey and navy 40-foot containers stacked two high, one reefer unit visible, straight aisles, soft haze. No machinery moving, no people. |
| HOME-04 | "Our starting point" full-width band (B) | **new** | 16:9 → 21:9 | 21:9, 16:9, 4:5 | Wide blue-hour view across a container terminal from the water's edge: ship-to-shore cranes with warm work lights, a berthed vessel, calm water reflecting deep blue sky. Horizon in the middle third; left half darker and calm for white text. No suspended loads. |
| HOME-05 … HOME-12 | Scrolling photo strip (B), 8 tiles | **new** | 4 × 4:5, 4 × 3:2 (alternate) | as master | See [strip set](#homepage-scrolling-strip-home-05--home-12). |
| HOME-13 | Movement brief band | keep `regional-road-v1` video + `-first`/`-last` stills | 16:9 | — | — |
| HOME-14 | "Human at the core" | keep `human-handover` | 3:2 | 4:5 | — |
| HOME-15 | "Documentation & compliance" | keep `compliance` | 3:2 | 4:5 | — |
| HOME-16 | Cape Town CTA | keep `cape-town` | 16:9 | 3:2 | — |
| HOME-17 … 22 | Services bento | use SVC-01 … SVC-06 | | | |

#### Homepage scrolling strip (HOME-05 … HOME-12)

One continuous story of a movement, left to right. Same light family (early morning) across all eight so the strip reads as one set.

| ID | Ratio | Prompt |
| --- | --- | --- |
| HOME-05 | 4:5 | Port gate at dawn: a white truck with a plain container waits at the boom gate, a gate officer in PPE holds a clipboard beside the cab window. Barrier arm and kiosk visible, no readable signs. |
| HOME-06 | 3:2 | Driver doing a pre-trip walk-around: crouched beside the trailer, gloved hand checking a tyre, cab door open, depot behind in soft focus. |
| HOME-07 | 4:5 | Close detail: gloved hands checking a container twist-lock on a trailer chassis, shallow depth of field, steel and paint texture. |
| HOME-08 | 3:2 | Reach stacker placing a container onto a waiting trailer in an open yard, operator cab in shadow, ground staff at a safe distance behind a painted walkway. |
| HOME-09 | 4:5 | Reefer unit close-up on a white container: hand in a glove pointing at the plain control panel, no readable digits, cool morning light. |
| HOME-10 | 3:2 | Truck on a long straight Karoo road at sunrise, seen from a low side angle, flat-topped hills, empty road, motion only implied (no blur trails). |
| HOME-11 | 4:5 | Operations coordinator at a desk by a window overlooking a yard: headset, notebook, out-of-focus screens with no readable content, natural face in three-quarter profile. |
| HOME-12 | 3:2 | Delivery handover at a customer warehouse dock: driver and receiver in PPE stand beside the open container doors, receiver holds a plain clipboard, pallets inside. |

### Services (P1)

All six are **3:2 dual-crop** masters (cards use the 4:5 crop, the Services page uses 3:2). The three existing 4:5-only service images retire so the set is consistent.

| ID | Service | Status | Prompt |
| --- | --- | --- | --- |
| SVC-01 | Containerised deliveries | **replace** `service-container` | White truck with plain grey 40-foot container leaving a container terminal lane at dawn, three-quarter front view, cranes and stacked containers behind in haze. |
| SVC-02 | Bulk load deliveries | **replace** `service-bulk` | Flatbed trailer loaded with banded steel coils and timber-crated cargo, secured with straps and edge protectors, inside an open-sided freight shed; worker in PPE checks a strap. |
| SVC-03 | Reefer container deliveries | **replace** `service-reefer` | White refrigerated container on a skeletal trailer, refrigeration unit facing camera at three-quarter angle, power cable connected to a yard reefer point, cool blue morning. |
| SVC-04 | Bonded & non-bonded cargo | **new** | Closed container at a secure bonded warehouse dock, intact bolt seal on the door, a customs-style officer in a plain navy uniform and a warehouse supervisor in PPE inspecting the seal together. No insignia, no readable paperwork. |
| SVC-05 | Import & export containers | **new** | Container vessel alongside a quay with a ship-to-shore crane, a line of three white trucks with plain containers queued in the truck lane below, high three-quarter angle, morning haze. |
| SVC-06 | Dangerous goods | **new** | Stainless ISO tank container on a trailer parked in a marked bay with spill kit and wheel chocks, driver in PPE and flame-resistant coveralls doing a walk-around. Placard holders present but **blank** (no UN numbers, no hazard text). |
| SVC-07 | Services page hero | keep `hero-regional-road` | — |

### Industries (P2)

| ID | Section | Status | Master | Prompt |
| --- | --- | --- | --- | --- |
| IND-01 | Hero | **new** | 16:9 | Aerial dawn view of a logistics park beside a highway: warehouse roofs, docks with trucks reversed in, container stacks, a ribbon of road leading to a distant port. Left 40 % sky and haze for headline. |
| IND-02 | Importers | **new** | 3:2 | Warehouse receiving dock: container doors open, pallets of plain boxed goods being counted by a staff member with a handheld scanner (no screen content). |
| IND-03 | Exporters | **new** | 3:2 | Produce or packaged goods being loaded into a reefer container at a packhouse dock, staff in hairnets and PPE, cool clean interior light. Generic plain cartons, no branding. |
| IND-04 | Port & depot movements | **new** | 3:2 | Container depot at blue hour under floodlights, truck entering between stacks, wet tarmac reflections. |
| IND-05 | Customer deliveries | **new** | 3:2 | White truck reversing to a factory dock, banksman in PPE guiding with raised hand, dock leveller and roller door visible. |
| IND-06 | Procurement teams | **new** | 3:2 | Two professionals in business-casual at a meeting table near a window with a distant port view, reviewing a plain printed route map and laptop (screen turned away). |

### Safety & compliance (P2)

| ID | Section | Status | Master | Prompt |
| --- | --- | --- | --- | --- |
| SAF-01 | Hero | **new** | 16:9 | Driver and safety officer in PPE beside a parked truck doing a checklist review at dawn, cones and a marked safe walkway, calm and orderly. Left 40 % calm. |
| SAF-02 | Dangerous goods card | use SVC-06 (4:5 crop) | | |
| SAF-03 | Bonded cargo card | use SVC-04 (4:5 crop) | | |
| SAF-04 | Documentation card | keep `compliance` | | |
| SAF-05 | Check 1 · Review | **new** | 1:1 | Overhead detail of a plain checklist on a clipboard, gloved hand with pen, hard hat edge in frame. No readable text. |
| SAF-06 | Check 2 · Confirm | **new** | 1:1 | Close detail of a container door bolt seal being checked between gloved fingers. |
| SAF-07 | Check 3 · Monitor | **new** | 1:1 | Coordinator's hand on a desk phone, out-of-focus wall map of Southern Africa (no labels legible), morning window light. |
| SAF-08 | Check 4 · Complete | **new** | 1:1 | Driver handing a plain envelope of documents to a receiver at a dock, only hands and forearms in frame. |

### About (P2)

| ID | Section | Status | Master | Prompt |
| --- | --- | --- | --- | --- |
| ABT-01 | Hero | **new** | 16:9 | Small team of four in PPE walking together along a depot safe walkway at sunrise, seen from behind and side, trucks parked in a neat row. Left 40 % calm. |
| ABT-02 | Reliability | **new** | 4:5 | Row of three white trucks with plain cabs parked perfectly aligned in a depot at dawn, low angle. |
| ABT-03 | Safety | **new** | 4:5 | Worker fastening a load strap, focused expression, PPE, hands and ratchet in sharp focus. |
| ABT-04 | Professionalism | **new** | 4:5 | Coordinator in a navy company-style shirt (no logo) on the phone at a yard office window, clipboard in hand. |
| ABT-05 | Our story | keep `story-truck-branded-v3` | | |

### Company profile, Careers, Resources, Login (P3)

| ID | Section | Status | Master | Prompt |
| --- | --- | --- | --- | --- |
| CPR-01 | Transport capability | **new** (logo) | 16:9 | Three white trucks with plain cab doors and different trailer types (container, flatbed with tarp, reefer) lined up diagonally in a depot, dawn. |
| CPR-02 | Visibility and safety | **new** | 3:2 | Dispatcher's desk at blue hour, large out-of-focus screens with abstract map shapes (no text), mug and notebook in sharp focus. |
| CAR-01 | Careers hero | **new** | 16:9 | Driver climbing into a white truck cab at sunrise, cab door open and plain, depot behind. Left 40 % calm. |
| CAR-02 | Careers support | **new** | 4:5 | Two colleagues in PPE laughing briefly during a yard briefing, candid, coffee cups. |
| RES-01 | Resources / FAQs band | **new** | 16:9 → 21:9 | Abstract top-down view of colourful-muted container roofs in a grid, early light casting long shadows. |
| RES-02 | Insight cover · Road | **new** | 3:2 | Highway bridge over a river valley with a single truck, overcast morning. |
| RES-03 | Insight cover · Port | **new** | 3:2 | Mooring lines on bollards at a quay, ship hull edge, water texture. |
| AUTH-01 | Login side panel | **new** | 4:5 | Depot at night under floodlights, rows of parked trailers, light rain reflections, calm and secure. |

Contact and Request a quote keep `cape-town` and `service-coordination`. Social sharing keeps `social-sharing.png`.

---

## 5. Quality checklist (reject and regenerate if any fail)

- Wheels round and on the ground; correct axle counts; containers sit on twist-locks.
- No text, numbers, plates, logos, flags, insignia or UN numbers anywhere.
- PPE correct for the setting; nobody standing in a live lane, under a load or between a truck and a dock.
- Hands have five fingers; faces natural; no one looks at the camera.
- Light and palette match the set (compare side by side with `hero-regional-road-branded-v4` and `human-handover`).
- Safe area respected (headline space, dual-crop subject centre).
- Not a copy or close imitation of a specific published photograph.

---

## Delivery

1. Branch `media/image-set-v2` from `main`. Commit only the files below; touch nothing in `app/`.
2. **Masters:** `media-masters/v2/{ID}.jpg` — full master size, JPEG quality 90, sRGB.
3. **Web exports:** `public/media/v2/{ID}-{crop}.avif` and `.webp` for every crop listed (for example `HOME-04-21x9.avif`, `SVC-01-3x2.webp`, `SVC-01-4x5.webp`). Widths: 16:9 and 21:9 at 2400 px; 3:2 at 1800 px; 4:5, 1:1 and 9:16 at 1200 px. AVIF quality 55, WebP quality 78. Use `scripts/export-media.mjs` conventions.
4. **Manifest:** `docs/media/generated-assets-v2.json` with, per image: `id`, `status` (new/replace), `master`, `crops`, `prompt` (as used), `generator` (model if shown), `date`, `notes` on any deviation.
5. **Contact sheet:** `docs/media/contact-sheet-v2.jpg` — all masters on one grid with IDs, for review.
6. Open a draft pull request titled "Media: image set v2 (tier P1/P2/P3)". Generate P1 first and push it before starting P2.
7. Logo slots (HOME-02, CPR-01): leave plain cab doors; Claude composites the genuine logo after approval.

Claude then reviews the contact sheet, places each `ID` into its slot on the canvas and in the site, and records the result in `production-manifest.md`.
