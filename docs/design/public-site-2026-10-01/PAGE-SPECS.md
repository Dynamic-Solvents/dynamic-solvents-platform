# Page and section specifications

Status: design approved on 2026-10-02. Build after Implement Plan. Use SITE-SPEC.json for exact order, route, copy, links, forms and photo keys. A generated screen is a composition reference. Source copy wins over misspelled or added text in an image. Do not extract a page bitmap into the website.

## Layout foundation

- Wrapper: .public-site on each public layout. Scope new colours, headings, spacing and motion to it. Portal styles remain outside this wrapper.
- At1440px:1280px content shell,80px gutters,24px grid gaps. From600–1439px:32px gutters. Below600px:20px gutters.
- Content breakpoints: desktop>=900px; tablet600–899px; mobile<600px.
- Navigation uses the compact menu below1100px, independent of content breakpoints.
- Sections:88px vertical padding desktop,64px tablet,48px mobile. The screenshot height is not a fixed CSS height.
- H1 max64px desktop,40px mobile,1.04 line height,-.045em tracking. H2 max42px desktop/30px mobile,1.10 line height. H3 24/22px; body16px/1.6; lead18px/1.55.
- Archivo700/800 headings and Inter Tight400/600/700 body, using installed fonts.
- Colours: navy#143650, action blue#2870A3, sky#54ACFF, ivory#F6F5F0, white#FFFFFF, body#596A78, rule#DCE3E8.
- Text links use action blue, not the lighter decorative sky blue. Focus:3px action-blue ring on light surfaces;3px sky-blue ring on dark surfaces;3px offset.
- Buttons min48px high,24px horizontal padding,6px radius. Inputs48px high,16px text,6px radius,1px border#7C8C99 (3.46:1against white). Pale rules remain decorative section separators. Touch targets at least44px.
- Flat rows, thin rules and white/ivory editorial sections. Avoid invented logos, metrics, testimonials, certificates, office maps and published jobs.

## Transparent navigation

Initial header is transparent and lies over the hero from the page's top edge. The image or continuous hero surface reaches behind it. There is no white navbar rectangle, border or shadow at the top.

Desktop height88px. Logo uses the real public/dynamic-solvents-logo.png, natural424:299 proportions, displayed120x85px. Its corner alpha was verified transparent. Do not redraw, recolour or replace it. Navigation order: Company; Services; Coverage; Resources; Contact; Login; Request a quote.

Use native details/summary disclosures for Company, Services and Resources. Summary has the native button/expanded semantics and aria-controls for its panel; do not add ARIA menu/menubar roles. Hide the browser marker and show one decorative Phosphor caret. Native disclosures remain usable without JS. Share a details name to keep one desktop group open; enhance older browsers to the same behavior with onToggle.

Dropdown links and group labels are exactly SITE-SPEC.json/nav. Services panel: two columns,720px maximum width,32px padding; six cargo links with one-line descriptions, overview first, Who we help and Safety links below. Resources: two columns,640px maximum width; planning guides/questions and company information; overview first. Company:280px maximum width, four links. Panels use opaque ivory,1px rule,8px radius and a subtle shadow. No photographs in any menu. Position below the header within viewport gutters; links have at least44px height.

Open on click/Enter/Space. JS enhancement closes on Escape, outside pointer, route selection and focus leaving the disclosure. Escape returns focus to its summary when focus was inside. Do not force hover or create a focus trap.

Mobile header72px:80x56px logo, compact Request a quote CTA and44px menu summary. Below360px shorten only the compact CTA to Quote so it fits; its accessible name remains Request a quote. The native outer disclosure exposes a full-width ivory menu below the header. Company, Services and Resources are native nested accordions, with one group open. Coverage, Contact and Login are direct links. Allow panel scrolling up to calc(100svh -72px). Closing the outer menu retains its trigger focus on Escape. No full-screen modal.

Readability belongs to the HERO layer:
- Light photo: full-width graduated ivory tint, opacity.84 from0–88px then fading to0 by190px; navy nav text. A separate subtle left veil supports hero copy. This tint must lighten dark roof/steel areas behind every nav label.
- Dark photo/split-dark hero: full-width navy tint, opacity.80 from0–88px then fading to0 by220px; white nav text. Keep the logo genuine. Header CTA is white with navy text on dark heroes.
- Ivory hero: one continuous ivory surface behind the nav and headline, with navy links. No separate header strip.
- After JS enhancement the header is fixed. At scrollY>=48px, use rgba(20,54,80,.88), blur12px, white links and the dark focus treatment. Without JS, header is absolute and scrolls away naturally; native menus still work.
- Do not infer colours from image pixels at runtime. Use the page's declared light/dark hero variant. Mobile interior pages switch to the light ivory title/photo stack.

## Hero composition

Home:760px minimum desktop height, road image full width, title max620px at left; keep truck and door decal unobscured at right. Homepage mobile uses home-road-hero-mobile,840px minimum height with room for the full vehicle in the lower third. Copy above it, primary button plus a secondary text link. Add an ivory readability veil behind the text, fading before the cab decal. Increase height naturally at320px or with zoom.

Photo-light full-bleed pages: Services overview, Who we help dark variant, Coverage, Company profile. Minimum680px desktop; preserve vehicle faces/doors and machinery when cropping. Use manifest focal points. Photo-dark uses the dark tint above.

Split-ivory service details and Safety/Resources: heading at left, assigned photograph at right, continuous hero behind header. Media occupies the right60% maximum, with natural ratio/contain where needed to retain whole equipment; blend its left edge into the hero. Minimum680px; grow for long titles. No distorted truck or person.

About and Careers: split-dark hero. Photo remains on the right with all illustrative faces clear; navy continuous left field, white copy and nav; minimum680px.

Plain ivory: Team, FAQs, Contact, Quote, Legal and both guides. Padding top170px desktop/112px mobile; heading max760px, intro max680px. Footer and all sections remain in normal flow.

Mobile interior pages: title/intro/actions on continuous ivory behind transparent header, then their assigned photograph at its natural ratio beneath the copy. Dark desktop variants also use navy mobile text on ivory. No aggressive narrow crop of a full truck or face.

## Section layout recipes

| SITE-SPEC layout key | Desktop | Mobile |
| --- | --- | --- |
| three-inline | Three equal columns; thin vertical rules; short facts | Three stacked rows; horizontal rules |
| four-facts | Four equal columns;16px values |2x2 at>=360px; one column below360px |
| split-photo-right | Text5/12, own image6/12 with one-column gap | Copy first, image second |
| editorial-two-column | Heading spans width; two balanced TEXT columns | One text column; no extra image |
| service-grid | Two columns of three flat cargo links; icon/title/summary/arrow | Six stacked rows |
| service-grid-detailed | Two columns of three; each title, intro paragraph, key requirement headings and detail link | Six stacked substantive entries |
| two-column-six |2x3use-case rows with icon and explanatory paragraph | Six stacked rows |
| two-column-four |2x2requirement rows | Four stacked rows |
| three-principles / two-column-three | Three equal text/icon columns | Three stacked groups |
| three-numbered | Three equal columns;01/02/03, title and body | Vertical numbered list |
| navy-editorial | Text max760px; optional decorative document/abstract line icon only | Single text column |
| navy-split-diagram | Copy left, own Home SVG right | Copy, SVG, accessible stage text stacked |
| navy-regional-diagram | Coverage's own three-step planning schematic; no geography | Same concept, HTML captions stacked |
| four-checks-diagram | Four Safety groups with connectors | One vertical sequence;2x2on tablet |
| two-resource-links | Two flat bordered or rule-separated text links; no thumbnails | Two stacked links |
| six-team-placeholders |3x2grid;3:4empty frames,24px gap |2columns at360–599px,16px gap;1column below360px |
| photo-editorial | Contact's coast photo and location copy; own photo only | Photo followed by copy |
| document-panel | Profile icon/copy left, external document CTA right | Copy then CTA; no fake PDF thumbnail |
| topic-links | Topic anchors in a row, wrapping as needed | Wrap into two columns or stacked links |
| faq-group | Native details summaries with thin rules; the first Services & cargo answer and first Quotes & enquiries answer open | Same content, full-width summaries |
| legal-reading-with-toc |240px contents rail,760px reading column,48px gap | Contents above reading text |
| guide-step | Main copy760px; numbered heading; concise useful-details line | Full-width readable step |
| static-checklist | Static blue tick/bullet icon plus title and explanation | Same content; no fake checkbox input |
| navy-example-brief | Four labelled HTML text rows with original decorative rules | Same rows stacked |
| cta-band | Default light tone: pale blue#E7F2FC, navy copy/action, text left and action right. Contact's strong tone: action-blue#2870A3 with white copy/action | Text then full-width action |
| quiet-note / review-notice | Legal/recruitment notes in normal flow, readable text | Same |
| quiet-contact-band | Ivory text section with contact-help copy and two ordinary links | Stacked copy and links |
| legal-links | Wrapped related-document links; include Privacy when viewing another document | Stacked/wrapped normal links |
| quote-form-with-sidebar | Form8/12, sidebar4/12,32px gap | Form first, sidebar after |
| contact-form-split | Contact information5/12, form7/12,48px gap | Contact methods then form |
| career-application-form | Reading/form column760px; fields remain stable | One full-width column |
| live-careers / vacancy-copy | Real server data and existing state branches | Same branches; no hidden state text |

All section ids are literal SITE-SPEC.json values. Use scroll-margin-top112px desktop/96px mobile. Preserve Services overview's legacy anchors containerised, bulk, reefer, bonded, import-export and dangerous while links now point to the dedicated routes.

Header/footer are shared UI, with text and the genuine logo only. Footer: brand plus Company/Explore/Resources/Contact at1440px. Tablet uses two link columns beneath the brand; mobile uses two link columns plus full-width Contact. Legal row wraps. Use every link and fact from SITE-SPEC.json/footer; no Southern Africa wording remains in public marketing copy.

## Team and dynamic vacancy rules

Team dataset initially has exactly six records with name, role, bio and image all null. Render the specified placeholder wording and CSS3:4frames. No generated portraits, fictitious names or real names inferred from release notes. Later user-supplied content replaces these null fields.

Careers keeps published_career_vacancies data, empty and unavailable branches. Vacancy pages keep the existing UUID-format guard/notFound and published role data. A well-formed missing/unpublished record keeps the existing closed-vacancy state: "This vacancy has closed." / "Applications are no longer being accepted." / "See current vacancies"; no application form. The review uses placeholder role labels to show the application layout; do not create that role in the database. The data has description and requirements, not a separate responsibilities column: render responsibilities only when present within the supplied description.

Artwork for a real vacancy is mapped to its actual UUID in a local content map, initially empty. Without a unique assignment use the ivory text hero. Never reuse vacancy-yard across different vacancy URLs. It is the review-template photo available for one future role. No database/schema change is needed.

## Form layout and functional states

SITE-SPEC.json/forms enumerates exact names, labels, required status, select values, endpoints and source files. Preserve both existing form components. No new country fields, progress wizard, automated price, quote upload or unsupported request body.

Quote: single-page form, three fieldsets. Contact details2x2; cargo/route2columns; handling checks2x2; notes/consent/status full width. At<600px all fields stack. The service display Break-bulk & consolidation MUST keep the submitted value Bulk load delivery. Country/location information belongs in existing collection/delivery fields and notes. Sidebar uses only quote-container-detail, checklist link and contact details. Sidebar follows the form on mobile.

Contact: desktop right-hand form is one vertical column in the review image: Full name, Email, Company, Enquiry type, Message, consent. Keep this order and column on mobile. No phone input; phone is a contact-method link. Message10–4000characters. Submit text exactly Send enquiry. Source component controls Sending…, success and failures.

Errors: pale red#FFF2F0 surface, dark#8A2C25 text,1px border,16px padding, existing role=alert and focus-field buttons. Focus ring stays visible. Inputs preserve values after failure. Never show success unless response.ok and result.ok===true. Reserve status space below submit. Sending disables submit and exposes aria-busy. Enquiry honeypot stays hidden and excluded from tab order; idempotency logic is unchanged.

Applications: name/email two columns, phone full width, optional cover note, native labelled PDF file input, consent and submit. Max5MB only. Keep vacancyId and FormData contract, busy/success/error branches and private upload path. The upload may have a styled wrapper but cannot become an unsupported drag/drop service. Real role description and requirements replace review placeholders.

Do not animate forms/status/error regions. Legal wording and review status remain verbatim from app/legal/[document]/page.tsx. Read MOTION.md for all other timing/state details.

## Deterministic control details

FAQ defaults: open Which cargo services can I enquire about? and What should I include in a quote request?; the other nine start closed. Native details remain independently usable.

Input/selection outlines use#7C8C99; decorative separators stay#DCE3E8. Text/action contrast ratios: navy/white12.55:1; muted/ivory5.12:1; action-blue/white5.33:1. With the prescribed full-opacity header-zone tint, worst-case navy text over a lightened black photo is7.97:1 and white text over a darkened white photo is6.80:1. These are design-token calculations; verify actual browser image crops after implementation.

Home mobile H1 is36px; keep sub-Saharan as an unbroken word. Home hero text/secondary link use navy, with a light readability veil through the copy zone fading before the truck. The photo fills the840px minimum hero; preserve the whole vehicle/decal. At widths below360px or enlarged text, use contain/bottom framing if needed to protect the complete truck.

Wide desktop Services/Resources panels are centered beneath the header shell, constrained by viewport gutters; Company remains under its trigger. Animate an inner dropdown surface, keeping the outer positioning wrapper stable. Service entries have one explicit detail link per entry, with a destination-specific accessible name.
