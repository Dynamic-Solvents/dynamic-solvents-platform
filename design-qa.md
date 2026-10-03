# Dynamic Solvents public-site refinement QA — 3 October 2026

final result: passed

This pass covers the implemented public presentation, interaction and preserved sign-in layout. It does not certify regulator registration, statutory compliance, a signed-in staff acceptance session or automatic production email delivery.

Product Design image-to-code/design-QA guidance was applied. The approved Regional Chapters composition and latest refinement specifications govern this result. The six-column navy footer, full-screen circular truck loader, five-second compact cookie notice and confirmed legal particulars supersede earlier sparse footer, corner loader and Draft badges. Genuine logo, route-owned photographs and truck decals are retained.

Fresh evidence is in `docs/release/qa-public-site-refinement-2026-10-03/`. Four baseline/revised footer, cookie and marker composites were opened together as reference/render inputs. Matching header, Contact and Quote component composites were also inspected. Full-screen loader frames and legal metadata/retention captures were inspected against their revised written specifications. Footer-only and legal-reading normalization hides the unrelated fixed header; the old mobile footer reference retains its historical header artifact. No application layout was changed for those captures.

| Surface | Verified result |
| --- | --- |
| Typography | Archivo/Inter Tight hierarchy, weights and natural wrapping retained. Footer links are 14px/22px with compact uppercase headings. Legal body remains at least 16px with readable paragraphs/lists; compact metadata replaces the old Draft section. |
| Spacing | Six desktop columns, three tablet groups, two phone columns, full-width phone brand/contact. 232 checks across 29 destinations/eight viewports have no findings or page errors. Only openings retain viewport minimums. Actual Chrome 200% zoom passes 28 destinations; 320px and landscape reflow pass. |
| Colours | Navy/ivory/sky remain consistent. Three Home nodes share the same visible sky fill, including 01. Transparent navigation and readable hero labels are preserved. |
| Imagery | Approved photographs, crops, responsive assets and genuine logo unchanged. Media tests retain ownership, original hashes, size and format checks. The inline truck and central logo follow the explicitly approved loader specification. |
| Content | Complete footer groups, six industry anchors, legal links, labelled correspondence address and genuine contact actions. Six Published legal documents retain 45 substantive sections and official links; PAIA distinguishes access information from an unverified separate manual. Team remains withheld; Careers has no invented roles. |
| Motion and consent | 23 consent/loading checks, 30 navigation/legal cases, ten content/graphic motion cases and four isolated form cases pass. Loader is tied to genuine pending navigation, orbits only the truck, releases immediately and cleans up inert/focus/scroll state. Cookie entry waits five seconds, animates smoothly and retains essential-only preferences/cross-tab behavior. |

The index-0 fill conflict, sparse footer, corner loader and oversized early cookie notice were corrected and recaptured. Final live review also caught the historical shared legal-hero Draft suffix: the active legal renderer now overrides that frozen reference text, and rendered/live assertions cover the heading as well as document metadata. No P0/P1/P2 presentation discrepancy remains open. Forms, errors, legal reading and live vacancy information remain stable.

Coverage is Playwright Chromium and actual Chrome tab zoom. WebKit is not installed; no physical Safari/iPhone result is claimed. Reduced motion, save-data, hidden-tab pause, no JavaScript and optional animation failure are covered by browser fixtures and retained contracts.

Typecheck passes; lint has zero errors and eleven existing prototype warnings. UI: 43/43; domain: 67/67 including the isolated enquiry-read regression; focused careers/bounded-form: 4/4; rendered tests with a fresh build: 9/9. Functional/dependency limitations are separate in the execution result and FINAL-VALIDATION.json. A visual pass does not close operational gates.
