# Jaranow Marketing Website — Claude Context

Marketing site for Jaranow: home (`/`), car wash (`/carwash`), laundry
(`/laundry`), rug cleaning (`/rugs`), fleet & corporate car wash
(`/business`), pricing (`/pricing`), careers (`/careers`), pitch deck (`/pitch-deck`), internal books
app (`/__/book`).

## Tech stack

React 18 + TypeScript (CRA) · React Router v7 · Tailwind · Framer Motion ·
React Hook Form · React Helmet Async · Lucide · Axios.

```bash
npm start   # dev server
npm run build
npm test
```

## Structure

```
src/
├── components/
│   ├── common/    # Header, Footer, OptimizedImage, PreloadImages
│   ├── home/  carwash/  wash/     # "wash" = laundry; folder predates the rename
├── pages/         # Home, CarwashLanding, WashLanding, WashRecommendation, Rugs, Business, Deck, Pricing
├── data/          # carwashPrices.ts - mirrors the printed carwash price list
├── seo/           # routes.json + SeoTags.tsx
└── App.tsx        # routing, lazy-loaded pages

brand/             # identity system — see brand/BRAND-STANDARD.md
public/brand/      # logo SVGs served by the site
docs/              # staff documents (HTML) + rasterize-docs.sh — see "Staff documents"
scripts/           # prerender-meta.js
```

**Adding a page:** component in `src/pages/`, lazy route in `App.tsx`, entry in
`src/seo/routes.json`, render `<SeoTags route="/new" />`.

## Conventions

- TypeScript throughout; type your props.
- Lazy-load pages with `React.lazy()`.
- Mobile-first; test at sm/md/lg/xl.
- Semantic HTML and real ARIA labels.

### Comments

Comments say **why**, never what. Keep one only for a constraint, a gotcha, or a
bug that would come back without it — one line, three at most.

- Don't restate the code, a name or a type. Don't narrate history ("used to",
  "first cut", "was removed") unless it stops a regression, and then in one line.
- Don't copy rationale that lives here or in `BRAND-STANDARD.md`. Point to it:
  `// deliberate — see CLAUDE.md "Roadside signage"`.
- No essays above functions, no section-label comments (`{/* Hero */}`), no
  commented-out code. The parked copy lists in `gen-bay.js`, `gen-noparking.js` and
  `gen-ad.js` are the exceptions.
- UI copy follows the same rule: say it once. A screen doesn't repeat its title in
  its subtitle, and a form doesn't say "optional" in both the label and a note.

### Book app (`/__/book`)

`src/book/hooks/useBook.ts` owns every Firestore read and write; sections only
render. Keep it fast on a tablet on mobile data:

- Ledgers (`sales`, `expenses`) listen to a `LIVE_WINDOW`. Anything older comes
  through `requestHistory` / `useHistory`, which fetches only the ledger that falls
  short. Never make a listener unbounded, except `loyalty` (`codeFor` numbers members
  by position) and `staff`.
- A write that touches more than one document goes in one `writeBatch`: one round
  trip, all or nothing. Move point balances with `increment()`, never with a computed
  total.
- Filter by date with `rangeTest(range)` (bounds resolved once), not per-row date
  maths. Format with the module-level `Intl` formatters in `format.ts`; never call
  `new Intl.*` or `toLocale*String` per row.
- A rug can be sold on a deposit: the sale's `amount` is what was paid upfront and
  `balance` what is still owed. Collecting it writes a second sale (`balanceOf`), dated
  that day, and zeroes the balance in the same batch - so every total stays money
  actually received, and nothing downstream needs to know about deposits. Don't book the
  full price upfront. Outstanding balances have their own listener (`owing`), since a
  rug can come back after its deposit has left the `LIVE_WINDOW`. Every rug sale takes
  a required phone number and a `tag` (`RUG-<ddmm>-<n>`, `nextRugTag` in `rugs.ts`)
  that staff write on the rug's label; the balance payment carries the same tag.
- On the admin PIN, Record a sale / Record an expense carry a Date field (`DayField`) for
  booking a past day. The row is stamped on that date at the current clock time (`backdate`
  in `useBook.ts`); today stays on `serverTimestamp()`. Staff always record today.
- Derive per-day sales through `payments.ts`'s per-array day index rather than
  scanning `sales` once per day.
- Heavy sections (`Reports`, `Payments`, `Staff`, `Hiring`) are lazy-loaded in
  `Bookkeeping.tsx`. Overview, Sales, Expenses and End of day stay eager.
- Payroll: a Staff doc's `account` (name, NUBAN, bank) is where salary is sent. Payments →
  Export payroll writes the bank's bulk-transfer upload (`jaranow-payroll-nov-2026.xlsx`
  layout: Account Name, Account Number, Amount, Bank) from each salaried person's `monthPay`
  balance (`payroll.ts`). Revenue share is paid weekly and stays out. `banks.ts` is that
  template's Guide sheet, so bank names are what the upload accepts. The file is built by
  `xlsx.ts` (no spreadsheet dependency) and only loaded on export.
- Days off: everybody in the Off rotation gets one day off a week, on a quiet day
  (`OFF_DAYS`: Monday, Tuesday, Sunday). The day is stored on the Staff doc as `offDay` and
  falls back to the day fewest people already have. An Off swap moves only that person's day
  for that week. The old one-Sunday rotation is gone, past weeks included.

### Hiring (`/careers` → Book → Hiring)

The `/careers` form writes straight to `car_wash_applicants` (Firebase is imported on
submit only); it does not go through WhatsApp. `firestore.rules` lets the public create
an application only in that exact shape - keep its `hasOnly()` list in step with
`APPLICATION_FIELDS` in `src/data/hiring.ts`, and deploy rules after changing either.
Stages: new → training (two days from `trainingFrom`) → hired, with bench and declined
on the side. Hiring writes the `Staff` doc and the applicant's `stage` in one batch.
The section and its listener are admin-only. The process behind it is `docs/hiring-playbook.html`; keep the two in step. Attendants are offered salary only. Archiving
a team member records `leftAt` and `leftReason`, which tenure and retention are measured from.
An archived person stays on Payments, the share split and past attendance sheets up to and
including `leftAt` (`onTeamOn` in `payments.ts`); salary for the days after it is not paid.

### Header and Footer

One shared `Header`/`Footer` for every page (no per-service Navigation).
`Header` props: `ctaLabel`, `onCtaClick`/`ctaTo`, `logo`.

`logo` selects the lockup: `'master' | 'carwash' | 'laundry' | 'rugwash' | 'business'` (default
`master`). Service pages pass their own line; homepage, pricing and anything
cross-service use master; `/rugs` uses `rugwash`, `/business` uses `business`. Another line is one entry in the `LOGOS` map plus the
SVG in `public/brand/`.

Header logo heights differ per variant **on purpose** (`h-11` master, `h-14`
sub-brand) so the `jaranow` wordmark stays the same optical size. Do not
normalise them.

### Styling

Tailwind. Primary Blue `#2563eb`, Ink `#0E1526`, Paper `#F2F5FB` — blue-biased
neutrals, not plain grey. `ink` and `paper` are Tailwind colours; blue is the
only accent (no cyan, green or purple — §4.2).

Page sections are built from `components/common/ui.tsx` (`SectionHeader`,
`PageHero`, `FactPanel`, `NumberedGrid`, `StepRow`, `TestimonialGrid`,
`FaqList`, `btn.*`, `openWhatsApp`). Use them rather than re-styling a section
by hand, so every page stays one system. Sections alternate Ink / Paper / white.

Enquiry forms that hand off to WhatsApp (the business quote, the rug pickup)
use `components/common/WhatsAppForm.tsx`, a thin wrapper over `EnquiryForm.tsx` (which
the careers form uses directly with its own `onSubmit`): fields are a config array, so a new
enquiry type is data rather than another copy of the carwash `BookingForm`.
Each page closes on `CtaBand`, the one full-accent surface per page.

Laundry plans are defined once, as `LAUNDRY_PLANS` in
`wash/PricingPlans.tsx`; `/pricing` imports them along with `PlanCard` and
`CustomPricingCard`.

### Animation

Motion is deliberately limited. **Do not reintroduce scroll-reveal animation.**
Keep motion only for hero entrances (`components/{home,carwash,wash}/Hero.tsx`),
`whileHover`/`whileTap` on buttons and cards, and `AnimatePresence` + `exit` for
the mobile menu, accordions and multi-step forms. One exception: the nudging arrow in the
header's hiring strip (`HiringStrip`, `animate-nudge`, `motion-safe` only) - it is the
only looping animation on the site; do not add a second. The strip sits above the bar on
every page except `/careers`, so the fixed header is 100px tall; heroes start at `pt-32`.

`whileInView`/`viewport` reveals were removed across all content sections.
Content stuck at `initial` opacity is the failure mode to watch for.

## SEO

**Per-route metadata lives in `src/seo/routes.json` — edit it there and nowhere
else.** Two consumers read it:

1. `src/seo/SeoTags.tsx` — `<SeoTags route="/carwash"/>` rendered by each page;
   handles title, description, canonical, OpenGraph and Twitter at runtime.
2. `scripts/prerender-meta.js` — runs after `react-scripts build`, writing one
   static HTML file per route (`build/carwash/index.html`) with tags baked in.

**Why prerendering exists:** this is a client-rendered CRA SPA, so
`react-helmet-async` only sets the head once JS runs. Facebook, WhatsApp,
Twitter and LinkedIn crawlers don't run JS. Every route used to be served the
same `public/index.html`, so every share preview fell back to the homepage's
tags. **Adding tags to a page's `<Helmet>` alone will not fix a broken share
preview.**

Four fields are handled by the prerender step only (head plumbing, not social
metadata, so `SeoTags` ignores them): `manifest`, `themeColor`,
`appleTouchIcon`, `noindex`. Each *replaces* the tag inherited from
`public/index.html`, for that route only.

**A route that installs as its own PWA must set `manifest`** — `/__/book` does.
Swapping `<link rel="manifest">` from a React effect is too late: the browser
reads the manifest as the document loads, so an install captured before the swap
gets `/manifest.json`, whose `start_url` is `/`, and the installed app launches
on the marketing homepage. The effect in `Bookkeeping.tsx` only covers
client-side navigation into the route. Changing a `start_url` does not fix an
already-installed app — it must be uninstalled and reinstalled.

`vercel.json` has a catch-all rewrite to `/index.html`; Vercel checks the
filesystem *before* rewrites, so prerendered files win and everything else falls
through to the SPA. Verify with:

```bash
npm run build && npx serve build
curl -A facebookexternalhit http://localhost:3000/carwash | grep og:
```

Page-specific JSON-LD stays in the page's own `<Helmet>`; keep it in sync with
the visible page. `theme_color` is `#2563EB` in both `manifest.json` and
`wash-manifest.json` — keep them in step with the accent.

`public/_redirect` is an inert leftover (singular, so never valid even on
Netlify). Ignore it.

## Meta Pixel

Pixel `1832433951223193` loads from `public/index.html` (base code + PageView)
on every marketing route; `stripMarketingHead()` in `scripts/prerender-meta.js`
removes it from `/__/book`. Booking-form submits fire a `Lead` event through
`trackLead()` in `src/utils/metaPixel.ts`, named by `content_name`: "Car wash
booking", "Rug pickup", "Fleet & corporate quote". It fires after validation
passes, just before WhatsApp opens. A new booking form passes `leadName` to
`WhatsAppForm`.

Price-card buttons that open WhatsApp directly are Leads too, named
"Price card - <item>": laundry plan and pay-per-item cards (tracked inside
`PlanCard`/`CustomPricingCard`, so both `/laundry` and `/pricing` count), rug
size cards, and the carwash cards on `/pricing`. The carwash cards on
`/carwash` are **not** tracked - they scroll to the booking form, whose submit
is the Lead, and counting both would double-count one booking. Verify in Events Manager -> Test Events, or with the Meta Pixel
Helper extension.

## Staff documents

`docs/` holds the documents staff read, as HTML rather than Markdown because they
are published as Artifacts and printed:

| Document | File | Artifact |
|---|---|---|
| Employee Handbook — work rules, offences and sanctions, salary advance | `employee-handbook.html` | https://claude.ai/artifact/Xz438PSTzH5SwUC6ajL2xU |
| Attendant Guide | `attendant-guide.html` | https://claude.ai/artifact/FSjZ9HY1P8fvyXhNrN7YNh |
| Cashier Guide | `cashier-guide.html` | https://claude.ai/artifact/X6WjDZPxUcK5L5a7Aq1m4f |
| Hiring Playbook — the always-hiring pipeline and why | `hiring-playbook.html` | not yet published |

They share one token set with the print pieces (Ink / Paper / accent, Archivo
Black over Rubik), so a document and a wall sheet read as the same brand.

**These are Artifact sources**, so they carry no `<!doctype>`, `<head>` or
`<body>` — the Artifact host supplies that skeleton at publish time. Each file is
published to a fixed URL; to update one, edit the file and republish **passing
that artifact's URL**, or a new publish silently creates a second artifact and the
link already in circulation keeps showing the old version.

The handbook is a signed document: the acknowledgement is against the version in
its masthead and footer, so bump both whenever a rule or a fine changes — people
who signed the old one need to sign the new one.

```bash
docs/rasterize-docs.sh                    # every docs/*.html -> docs/pdf/
docs/rasterize-docs.sh employee-handbook  # just one
```

A4 with a 14×16mm margin (`PAGE_SIZE` / `PAGE_MARGIN` override). Output is
gitignored — regenerate rather than commit. Like the brand rasterizers this pulls
Rubik and Archivo Black from Google Fonts and so needs network; unlike them it
**checks the finished PDF for embedded faces and fails the run** if the fonts did
not load, because a silent fallback to system sans is otherwise invisible in a
PDF.

Loyalty card serials in the cashier guide are `LOY-001…`, matching `SERIAL` in
`brand/gen-card.js`. Keep the two in step.

---

## Brand identity

**`brand/BRAND-STANDARD.md` is the authority.** Read it before touching any
logo, lockup or brand colour.

Direction "Drop": custom-drawn `jaranow` wordmark + abstract water-drop symbol.
The wordmark is **drawn geometry, not a font** — never re-set it in a typeface.

**The letterforms are a small alphabet, not a font.** `gen-marks.js`'s glyph
table carries only what the assets need — `jaranow`, the service names, the
carwash address, and capital `B` `O` `K` for the books app icon. Setting anything else means
*drawing* the missing glyphs on the documented construction (coordinates are stroke centres, every curve radius 14).
See BRAND-STANDARD §2.1, including the inherited quirk to preserve: straight
stems end at y=100 and overhang to 107, curved bottoms stop at 93.

Live assets served from `public/brand/`: `jaranow-logo-white.svg` (master
knockout), `jaranow-logo.svg` (master duo), `jaranow-carwash-white.svg`,
`jaranow-laundry-white.svg`, `jaranow-rugwash-white.svg`,
`jaranow-business-white.svg`, `jaranow-symbol.svg`, `favicon.svg`. Each
sub-brand file is a copy of `jaranow-<line>-by-jaranow-white.svg` from
`brand/jaranow-blue/svg/` - regenerate there, then copy.

Four service lines exist: `carwash`, `laundry`, `rugwash` (rug cleaning) and
`business` (fleet & corporate car wash), all set from glyphs already in the
table and all on the same 625.7 × 207 frame. A new line goes in `A` **and** in
the `DUO_ONLY` emit list in `gen-marks.js` - the generator only writes what that
list names, so an entry in `A` alone silently produces nothing.

Sub-brand rule: service name under the wordmark, flush left, 40%, tracked wide —
read as "Laundry by Jaranow"; the word "by" is never drawn. Symbol minimum 24px;
the favicon build uses a tighter crop to hold the counter open at 16px. App icon
and favicon builds are **not** interchangeable. Flat only: no gradients,
shadows, bevels or outlines on the mark.

### Generated assets

Everything below is **generated, not hand-drawn**. Copy and geometry live in a
data array at the top of each script; the HTML and PNGs are build output and a
hand edit is silently overwritten on the next run.

| Piece | Script + rasterizer | Output | Data |
|---|---|---|---|
| Marks, lockups | `gen-marks.js` | `jaranow-blue/svg/` | glyph table |
| OG share cards | `gen-og.js` · `rasterize-og.sh` · `sync-og.sh` | `public/{jaranow,carwash,wash}/` | `CARDS` |
| Pocket cards | `gen-card.js` · `rasterize-card.sh` | `card/png/` | `CARDS`, `ACCOUNT`, `SERIAL` |
| Price lists | `gen-pricelist.js` · `rasterize-pricelist.sh` | `pricelist/png/` | `LISTS` |
| A5 flyer | `gen-flyer.js` · `rasterize-flyer.sh` | `flyer/png/` | `FLYERS` |
| Recruitment posters | `gen-poster.js` · `rasterize-poster.sh` | `poster/png/` | `JOBS`, `FORMATS` |
| Meta ads (rugs, business) | `gen-ad.js` · `rasterize-ad.sh` | `ad/png/` | `ADS`, `FORMATS` |
| Roadside signage | `gen-sign.js` · `rasterize-sign.sh` | `sign/png/` | panels, `SERVICES` |
| Wash-bay banners | `gen-bay.js` · `rasterize-bay.sh` | `bay/png/` | `BAY`, zones |
| No-parking notices | `gen-noparking.js` · `rasterize-noparking.sh` | `noparking/png/` | `COPY` |
| Tee mockups | `gen-tee.js` · `rasterize-tee.sh` | `tee/png/` | `CHEST_UNITS` |
| Book app icon | `gen-appicon.js` · `rasterize-appicon.sh` · `sync-appicon.sh` | `public/book/` | `sizes.txt` |

Regenerate marks with `node gen-marks.js blue jaranow-blue`. Every other piece
is `node brand/gen-X.js && brand/rasterize-X.sh`.

**Rules that apply to every generated piece:**

- **Rasterizing needs network** — Rubik and Archivo Black are pulled from Google
  Fonts at render time. A failed load silently falls back to system sans. The ₦
  (U+20A6) comes from the latin-ext subset and is where it shows first. Always
  eyeball the PNGs afterwards.
- **Pages are fixed-size with `overflow:hidden`.** Copy that outgrows its box is
  clipped, or slides under the accent bar, rather than making the page taller.
  Read the legibility table a script prints after changing any size.
- **Print pieces are 300dpi with 3mm bleed**; hand PNGs to the printer as-is,
  they add crop marks at the trim line. **Large format is 2px/mm (~51dpi)**,
  which is correct for the viewing distance — do not "fix" it to 300dpi.
- **Scripts emitting several canvas sizes write a `sizes.txt` manifest**; the
  rasterizer reads it rather than hardcoding a window size.
- **Headless Chrome will not open a window below ~500px or above ~16,384px.**
  Below, it silently screenshots a crop of a larger viewport — so render big and
  resample (`gen-appicon.js`). Above, author at half scale and shoot with
  `--force-device-scale-factor=2` (the `dsf` column in `sizes.txt`, used by the
  40ft bay back wall). Dropping the `dsf` column silently halves resolution.
- **Chrome will not *paint* a surface that wide either, and fails silently** —
  the PNG is the right size with artwork in a band at the top left and flat
  background everywhere else. The surface is measured in *device* pixels, so
  `dsf` moves this ceiling rather than clearing it. Past `PAINT_MAX` the page is
  emitted as tiles (`<base>.t0.html`…) and rejoined after rasterizing by
  `brand/stitch-png.js`; `gen-bay.js` and `rasterize-bay.sh` are the worked
  example. Always eyeball a panel wider than ~12,000px — a part-painted file
  looks like a successful run.
- **Type is sized from viewing distance, not by eye** — roughly 25mm of cap
  height per 3m of comfortable reading.

### Per-piece constraints

**OG cards.** `sync-og.sh` holds the generated-name → served-path mapping (names
differ, e.g. `opengraph-laundry.png` → `public/wash/opengraph.png`); keep it in
step with `ogImage` in `src/seo/routes.json`. Headline caps at `15ch` — watch
for orphaned words.

**Pocket cards.** 85×55mm trim + 3mm bleed, so both share one press setup. The
accent bar must be *taller* than the bleed or the cut removes all of it. Bank
details live in `ACCOUNT`; a 10-digit NUBAN is auto-grouped 3-3-4 for reading
aloud.

*Loyalty card — six slots: five stampable, then the reward.* The offer is
**5 points = 1 free wash**, so slots 1–5 get stamped and the sixth (accent
filled, carrying the drop) is the free wash those points buy, never stamped.
Drop a numbered slot and the card silently becomes "buy 4, get the 5th free".
The free wash is the **sixth** visit — never write copy promising a free *fifth*
wash.

Cards carry a printed serial (`LOY-001`…, from `SERIAL`), so there is no
write-in field. It is a handle for the ledger, not an enforcement mechanism —
whoever holds the ledger is the actual system.

```bash
node brand/gen-card.js --batch=100       # LOY-001..LOY-100
node brand/gen-card.js --batch=101-200   # the next run
brand/rasterize-card.sh batch            # -> card/batch/png
```

`--batch` takes a count (starting at 1) or an **inclusive range**. Use the range
form on every run after the first: regenerating from 1 reissues serials already
in customers' hands and puts two people on one balance. The generator prints the
next run's flags after each batch — copy that. It also wipes `card/batch/` first,
so copy an earlier run out before generating the next. Past `SERIAL.pad` digits
serials get wider and the run mixes widths; the generator warns.

Only the **back** varies — every front is identical, so the press runs one static
front and N variable backs. Output directory is an optional first argument
defaulting to `brand/card`, which is where the rasterizer looks.

**Price lists.** A4 portrait, for laminating at the forecourt or counter. `price`
takes a number (grouped, ₦-prefixed) or a string printed verbatim; `unit` and
per-item `note` are optional, as is a section `title`. Keep figures in step with
`/pricing` and "Pricing information" below — a laminated sheet outlives a deploy.

A list may carry a `cover` (`{ headline, sub }`), which emits a matching front
sheet as `<file>-front.png`. The cover sells on **care and detail, never price**,
and its foot reuses `footer.left` — don't repeat the address in `sub`.

The carwash sheet puts the three everyday washes in a `cards` section (Paper
cards, as `/pricing` shows them) above "More car care" and "Rug" as rows. The
plain all-rows sheet it replaced is gone, and so is a car drawing tried in the
header - removed on the owner's instruction; the sheet is figures, not a picture.
`src/data/carwashPrices.ts` still mirrors these rows; only the grouping differs.

Two things that look like bugs and are not: the list block is centred between
header and footer, so a two-row card sits with a lot of air around it; and the
drop watermark bleeds off the **right edge only** on the price page (crop it top
or bottom too and only the tip stays, reading as a triangular smudge).

**A5 flyer.** **It sells Jaranow, and it is general** — the same sheet must work
handed over at the desk, at the market, through a door, or left on a counter, so
nothing on it may be true of only one place, campaign or day. A market-specific
pitch was removed deliberately; re-adding a campaign line is a regression, and
something that specific wants its own entry in `FLYERS`.

**No prices, and no service list.** It sells *how the work is done*: a full
accent field carrying the headline ("Your car deserves a proper wash."), one
sentence, and the photographed car from `brand/art.js` standing on the field's
bottom edge at the right; then on Paper three icon `points` about the care
taken (each set on exactly two lines, so the row sits level), the loyalty offer drawn as the card itself (five numbered slots and the
accent sixth - never a free fifth), and the number beside the full address
("6th Avenue, Gwarinpa · Opp. Royal Care Specialist Hospital", owner-supplied). It is the one piece that
leads on accent, with an Ink bar because the accent is already the top of the
sheet. It used to carry the wash types with inclusions, which is a price list
with the figures removed. The wash types and figures live on the laminated wall
list and `/pricing`; this sheet's job is to make someone want to come at all.
**The flyer is therefore not one of the places the carwash services must stay in
step.** Its copy describes booking and hours positively ("Book on WhatsApp",
"Open daily") - the site's removed lines ("just drive in", how to pay, "checked
before you leave") stay off it too.

Headline and WhatsApp number are **Archivo Black** — the face the roadside panels
use for `CAR WASH`, so the sheet in a hand and the sign they drove past read as
one thing. A5 has a third of A4's area and every block is fixed: a third headline
line or a longer `sub` runs into the car, so check the PNG.

**Recruitment posters.** One sheet, three canvases: `a4` 2551×3579 (print),
`feed` 1080×1350 (Meta 4:5 — the one to run if you run one), `story` 1080×1920
(Stories/Reels/WhatsApp status). Every format is authored in one design-mm space 216mm wide and
rendered at its own px/mm.

**The attendant sheet has four concepts, built to be tested against each other**
(same idea as the Meta ads). Each is **one blunt headline over one picture** - a
first cut of B (a where-you-stay diagram) and C (a numbered steps card) was
dropped because it had to be worked out, so do not bring back a diagram or a list:
**A "the work"** (Paper, `split`, the wash scene - "Looking for work? Come and
join us."), **B "the place"** (Ink, `stage`, the same scene under the bay's canopy -
"Car wash work in Gwarinpa."), **C "applying"**
(Navy, `stage`, the form on a phone with a thumb on the button - "Apply free with
your phone."), **D "the announcement"** (Ink, `split`, the scene with a second attendant -
"Vacancy! Car wash attendants."). Pick one for the wall; run them as ads and
let the Book's source report choose.

**Poster and flyer copy speaks everyday Nigerian English, direct and common** -
the owner's instruction: the way a notice on a gate says it. "Vacancy", "we
need", "where you stay", "collect money", "chat us", "every day", "a proper
wash", one "no wahala". Pidgin as a headline ("well well") was rejected as weird. Short sentences, nothing that needs working
out, and not full Pidgin. The rest of the copy rules still bind it: nothing
unconfirmed, no selling on price.

Each carries the lockup and a `Vacancy` tag, the role as kicker, an Archivo
Black headline (the one loud line, §6.2; a script shrinks it to fit), one line of
`sub`, three `facts`, and the apply band. **They apply through `/careers`, not
WhatsApp** - that is the playbook's whole pipeline. Print carries a QR to
`?src=qrcode`, the typed URL, and the WhatsApp number as a "can't scan" fallback
(whoever answers enters that applicant in the Book, or they are lost to it); feed
and story carry a button-shaped pill and the URL, and the ad's own link takes
`?src=meta` (`?src=whatsapp` when the story goes on a status). The QR is
hand-rolled in the script (version 3-M, 42 bytes) so the brand scripts stay
dependency-free; **scan the printed A4 after changing it**.

Drawings use palette colours only, so people are Ink (no skin brown, §4.2) and
need a light field: on a dark ground set `panel: "paper"`. The art panel takes
whatever height a format has left, so nothing is tuned per format; `type` still
scales text (a4 1.18, feed 1.12, story 1.32) and `story` keeps big
`padTop`/`padBottom` to clear Meta's UI. Print pins an exact `pxH` because
rounding 216mm to a whole 2551px loses half a pixel.

The cashier sheet uses the same layout (Navy, a cashier at the counter - "We need
a cashier.") but **applies by WhatsApp**, because `/careers` only takes
attendants: `apply.whatsapp` swaps the QR to the `wa.me` link and the big line to
the number. Its facts are its own (8am–7pm daily) - do not copy the attendant's
"5–6 days a week" or "No CV · No form fee" onto it unconfirmed.

**A, B and D draw one shared scene**, `WASH_SCENE` in `brand/art.js`: a drawn
attendant on a pressure-washer lance, working a **photographed** car. The A5
flyer takes the car from it. Change the scene there, never per piece.

*The car is a photo, on the owner's instruction.* It is their reference shot of a
Mercedes GLE Coupe from behind (`brand/gle-coupe.png`), cut out along `CUT` and
placed by `REF`; four drawn cars were rejected first, the last two as "nothing
like the GLE". It keeps its own colours (black paint, red lamps) and badge - a
photograph is not a palette choice, so §4.2 does not apply to it. Only the
number plate is covered, with a Paper plate carrying the drop: never print a
stranger's registration. **The photo is a 1050px Instagram screenshot of someone
else's picture**, used knowingly: it is soft at A4 (about 1.4x upscaled) and not
ours by right. Replace it with the owner's own photo of a car in the bay when
there is one - a new photo needs a new `CUT` and `REF`, and the cut edge wants
checking for slivers of background.

*The attendant stays drawn*, like a stock illustration and not a pictogram: true
proportions (about seven and a half heads), faceless, in the accent crew tee,
with a soft ground shadow. Two cartoon cuts were rejected before it (a stick
silhouette, then a smiling big-headed figure), so do not drift back. Lather is a
small cluster of bubbles where the water lands - never clouds - and water is a
soft white fan with mist. The figure is palette-only, skin included (`SKIN`),
which is why it needs a light field. D's second attendant is the first mirrored,
holding a sponge to the far side.

Facts are the ones confirmed on `/careers` (₦50,000–₦70,000 a month, 5–6 days a
week, 8am–7pm). **Do not print a wage, shift pattern or benefit that has not been
confirmed** - a sheet on a wall outlives the conversation that set it - and sell
the job on care and integrity, never on out-paying. Meta throttles text-heavy
creative; pair these with short primary text rather than adding copy to the image.

**Meta ads.** Two concepts per offer, built to be A/B tested against each
other - they differ in idea *and* look, so a winner tells you something:
**A "result"** (Ink, `split` layout, before/after art) and **B "problem"**
(Paper, `stage` layout - headline first - with a situation drawing: the rug too
big for the washing machine, the fleet parked in its own car park). Each ad sets
`ground` and `layout`; on Paper the lockup must be the `-duo` file (§8.8).
**C "outcome"** runs on a deep navy (`NAVY`, 40% accent into Ink - a shade of
the palette, not a new hue) and shows life after the service and what it buys
you: a fresh rug in a living room ("Fresh, clean rugs. Free pickup &
delivery."), a spotless fleet lined up ("A spotless fleet. A sharper brand.").
Say a benefit once or twice, not in every slot - the rug ad carries "free" in
the headline and the button only. An `accent` ground also exists (Paper
button, Ink bar and stop) but is not in use.
**D "benefits"** (Paper, `list` layout, no drawing) is the headline then an Ink
card of three ticked `points` - each a result or benefit the customer gets
("Smells fresh", "Drivers stay on the job"), never a process step.

Concept A's device: a flat **before/after split** of the thing
we clean (a rug, a company van), dingy left and fresh right with a slider
handle between, so the result lands before a word is read. Then an Archivo
Black headline selling the end result, one sentence, a blue button-shaped pill
and the WhatsApp number. `feed` 1080×1350 and `story` 1080×1920 (content kept
out of Meta's top 13% / bottom 18% - the empty bands are deliberate).

Grime is Ink at low opacity, never a brown (one accent, §4.2), and is clipped to
the object's silhouette as well as the left half - without the silhouette clip
stains float on the panel. The handle height is per drawing (`handleY`) so it
never covers text; on the van it sits between the wheels, off the YOUR BRAND
panel. **No prices** (flyer rule). Headline breaks are `\n` only; a script
shrinks the headline after fonts load until the longest line fits. Alternative
headlines to A/B test are listed above `ADS`.

**Roadside signage.** 21 panels — seven layouts × three grounds, each plus 20mm
bleed (a fabrication allowance, not a proportion). The last four are alternative
treatments of one XL sheet, **not a set to print together**; a site gets one.

| ground | field | band | lockup |
|---|---|---|---|
| `ink` | Ink | accent | `-white` |
| `blue` | accent | Ink | `-white` |
| `paper` | Paper | accent | `-duo` |

Lockup colourway and watermark opacity are **per ground** — a knockout mark
vanishes on a light field, and .04 that ghosts on Ink is invisible on Paper. Per
§8.8 dark grounds take `-white`, light take `-duo`; the accent colourway never
sits on a dark ground. Prefer Ink in direct sun; Paper for under cover or against
a dark wall.

| layout | trim | headline | reads at |
|---|---|---|---|
| portrait | 900×1800mm | 230mm, stacked `CAR / WASH` | ~20m |
| landscape | 2400×1200mm | 300mm, one line | ~26m |
| landscape-minimal | 2400×1200mm | 355mm, one line | ~31m |
| landscape-minimal-xl | 4800×2400mm | 1130mm, stacked | ~98m |
| ...-xl-split | 4800×2400mm | 810mm, stacked in a 60% column | ~70m |
| ...-xl-band | 4800×2400mm | 730mm, one line under a band | ~63m |
| ...-xl-block | 4800×2400mm | 920mm, `CAR` on field / `WASH` knocked out | ~79m |

The two orientations are **not the same design scaled**. Portrait is
width-constrained so the headline stacks; landscape has room for one line *and*
larger. Prefer landscape where the site allows.

`landscape-minimal` is the lockup and `CAR WASH` and nothing else — a different
job, not a stripped panel. Use full landscape where people are stopped or walking
and can read a phone number, this one where they are driving. Dropping those
lines is what pays for the size, and they resolved at ~7m anyway. The dot field,
drop and accent bar stay: they are construction, not content.

`landscape-minimal-xl` is for a gantry, wall or hoarding. Scaling the smaller
panel was the first cut and wasted what the size buys, so **the headline is the
panel**: `CAR / WASH` stacked flush left, lockup reduced to a signature, no drop
(`edge: true`). Sizes are solved from measured Archivo Black widths — `CAR WASH`
5.960× its font size, `CAR` 2.319×, `WASH` 3.313×. One line would be width-bound
at 765mm; stacking removes the width bind and makes it height-bound, giving
1130mm. Stacking is worth ~37m here, the *opposite* of portrait. `WASH` fills 82%
of content width, ragged right by design — do not track the lines to justify both
edges, since `CAR` needs ~200mm of letter-spacing and that opens the counters at
exactly the distance the panel exists for. The lockup is 640mm because below ~600
it looks forgotten, and every millimetre above comes off the type.

Three alternative XL treatments, selected per panel with `style`. Choose on the
site, not on taste:

| style | what it is | pick it when |
|---|---|---|
| `edge` | headline fills the sheet, lockup a signature | distance is everything (~98m) |
| `split` | type in a 60% column, solid drop anchoring the right | seen obliquely or in passing — the only one recognisably Jaranow with the type covered. Costs ~28m |
| `band` | full-bleed accent band holding the lockup, one line below | the sign competes with others — 440mm of blue across 4.8m reads before any letter. Weakest at distance (~63m) |
| `block` | `CAR` on field, `WASH` knocked out of a full-bleed block | boldest graphic without giving up much distance (~79m) |

Gotchas in those: `split`'s drop is the **only** build where the symbol is not
cropped (a cropped drop reads as a watermark; here it must read as an object),
and its opacity derives from the ground's `wmOpacity` × 4. `band`'s lockup is
always `-white`, never `g.lockup` — that variable is the colourway for the
*field*, and on paper it disappears against the band. `block` has **no accent
bar**: the block is the bar grown until it holds type, and two accent edges make
the sheet a sandwich; its `CAR` sits hard against the block so the colour boundary
falls inside one headline. The bottom-weighted result is deliberate.

The drop is sized off the panel (`h*1.25`, cropped `w*.125` past the right edge)
rather than hardcoded, and the dot field takes a per-panel `dot: {pitch, size}`
override (60/3.0 on XL, not a doubled 68 — doubling is optically identical at
twice the distance, but this panel is walked past too, and at 68mm the field
reads as discs rather than texture).

`CAR WASH` is **Archivo Black**, not Rubik — at 20m what carries is stroke weight
and letter width, and Rubik 700 is a text bold. Everything else stays Rubik. This
is not a wordmark substitution (§8.1): the lockup beside it is the drawn SVG.
Each face carries its own `capRatio`, because the legibility table is computed
from it — swapping the face without the metric silently reports wrong distances.

Two things the distance discipline caught, worth preserving: the `carwash` line
inside the lockup is only ~30mm cap (≈3.6m), so the lockup says *who* but not
*what* at road distance and `CAR WASH` must be the headline in its own right; and
unstacking portrait's headline costs ~8m of range.

`SERVICES` is **grouped rather than flat** because panels have different room:
portrait sets one group per line (all four on one line overruns its 780mm width
and wraps where the design did not choose), landscape runs them together. Keep
groups balanced at two each — a group of one orphans on portrait. Must stay in
step with `gen-pricelist.js` and `src/components/carwash/Pricing.tsx`.

Hours (`Open daily · 8am–7pm`) match the carwash OG card. Prices are deliberately
absent. There is no "drive in" line on either panel — it was dropped
deliberately, so re-adding it is a decision, not a fix.

**Wash-bay banners.** The inside of the bay: `back` 40×7ft (one piece, 3 zones),
`left` and `right` 17×7ft (1 zone each), plus a 3D mockup for placement approval
(**not artwork**) and an A3 print-spec sheet. The bay is **wide, not deep** — four
cars side by side, so the back is the long wall. All three are the same height,
which lets the room use one construction: dot field, ghost drop per zone, centred
copy, accent bar. `BAY` carries the geometry; re-measure for a second site and
everything follows.

**All three hang with tops on one line at 2700mm AFL** (bottom edge 566) — that
single line is what makes three surfaces read as one room. Copy is centred in the
panel, so the block's optical centre lands at ~1660mm, about standing eye height.
A parked saloon masks the wall to roughly 1380mm seen from outside, so a tall
block's last line can fall behind a car when the bay is full. Accepted; the fix
where it bites is to raise the banner, not shuffle copy upward.

**The back wall's three zones are thirds of the wall, not one per bay.** Four bays
at 3048mm pitch against three zones at 4064mm means boundaries fall mid-bay and
the centre zone serves the two middle cars — the right trade, because it puts the
lockup dead centre, which is the shot every finished car is photographed in front
of. **The lockup appears once in the whole room**; other zones carry the ghost
drop only.

**The four values are spread one per zone and never repeated** — "WE TAKE OUR
TIME" already says "we don't rush your car", so only one is on a wall. The right
wall used to carry the wash names and a pointer to the price board; that was a
price list with the figures taken out and is deliberately gone.

**Every heading is Archivo Black, a documented departure from §8.12** ("more than
once on a surface" is listed as misuse). The back wall is one banner carrying two.
The reasoning: §8.12 exists so one line is the loudest thing a viewer takes in,
and a 12m wall read from four bays is three surfaces in every sense except how it
is printed — a driver in bay 1 never sees zone 3 as competition. **Hierarchy is
therefore carried by size, not face**: zone 1 at 430mm leads, statements sit at
310–360, Rubik 700 is left to sub lines and the phone number. Keep any new zone
below 430mm. On a smaller surface §8.12 still applies as written — this is not a
precedent for a flyer or a card.

Alternative copy for both statements is kept in the `zones` data as commented
lists beside the line in use. Archivo Black runs roughly 0.67 × font size per
capital, so a longer line must come down in size; re-check width against the zone
(3824mm back, 4662mm return). Every line is `white-space:nowrap`, so overlong copy
is clipped rather than wrapped.

**Ink or Paper, one ground for the whole room.** No blue field — a whole room of
accent has no accent (§9). Ink for an open or sunlit bay, and it is what makes a
wet car read as clean; Paper for a covered or dim one. A mixed set reads as three
separate signs.

**No-parking notices.** `a3` 297×420mm (50mm headline, ~4.3m, wall plate beside
the bay), `a2` 420×594mm (71mm, ~6.1m, frontage), `gate` 900×300mm (110mm, **one
line**, ~9.5m, gate or bay head). Plus `noparking-formats.png`, an A3 comparison
sheet at 1:5.

**This is a private-property notice, not a statutory traffic sign.** No legal
force, and it deliberately does not imitate one: no red, no circle-and-bar
roundel, no reflective spec. Red is a second accent hue (§4.2) and a blue roundel
is a counterfeit road sign — it reads as one at a glance, carries none of the
authority, and looks worse the closer you get. Anything enforceable (tow-away,
clamping) is a regulated artefact and does not belong here.

**The lockup, the headline, the bar, and nothing else.** An earlier version
carried a reason line and a number to call; both were removed deliberately and the
copy is parked in `COPY` rather than deleted. A notice read from a moving car has
one job. It is also the only piece in the system with no sentence on it at all,
which is its own signal — anything on that wall with a paragraph is marketing, and
this is not. Re-adding a line is a decision, not a fix, and must be re-solved
against the height table: the strip's headline is 110mm *because* nothing sits
under the block, and was 98mm when something did.

**The headline is knocked out of a full-bleed accent block**, unlike every other
piece, which sets type on the field. A colour block spanning the full width has
the visual grammar of a sign, and this must be distinguishable at a glance from
marketing on the same wall — anyone who reads it as an advert ignores it. The
block carries less side padding than the field (0.6 × safe), because knockout type
can sit closer to the trim; that margin pays for the headline size.

**The strip reads furthest despite being the smallest sheet** — "NO PARKING" fits
on one line, so the headline is not width-bound by "PARKING". Prefer it wherever
there is somewhere to fix it. It still runs out of room first, on height: at 240mm
usable the block alone takes 158.

**The block sits on the plate's centre line, and that is arithmetic.** On the
portrait plates the lockup sits above the block, so the gap *below* is set to the
lockup's height plus the gap above, or the block rides high and the sheet reads
bottom-heavy. Lockup height comes from `LOCKUP_RATIO` (207/625.7, the §3
sub-brand frame), so it stays correct if the lockup is resized. The strip keeps a
symmetric gap instead. Headline sizes are solved against a measured metric —
Archivo Black runs ~0.706 × font size per capital at this tracking, so "PARKING"
is 4.94× and "NO PARKING" 7.06×. Every size leaves ~10% slack either side; do not
spend it.

**Tee mockups.** Three 1800×1100 sheets (Ink, black, white) showing front and
back. **Mockups, not print artwork** — they approve placement and cloth. A printer
gets the SVGs from `brand/jaranow-blue/svg/`, the millimetre figures in the
captions, and the back's type converted to outlines:

| print | artwork | size |
|---|---|---|
| front, left chest | `jaranow-symbol-<white\|black>.svg` | 45mm |
| back, top | `jaranow-lockup-horizontal-<white\|black>.svg` | 190mm |
| back, under it | `CAR / WASH` stacked, Archivo Black | 280mm wide |

The back is the roadside panel worn: the **master** lockup, then `CAR / WASH`
stacked, **everything on the back's centre line** (flush left looked off-centre on
a body, because `CAR` is shorter than `WASH`), so the crew and the sign read as one. It is the master and
not the carwash lockup on purpose - the back says "car wash" once, in the shout.
**No address on the shirt** — removed deliberately; the earlier design (lockup on
the chest, address lockup across the back) and the Paper cloth are gone. The
block's width is set by `WASH` (3.313× its font size).
Cloths are **Ink, black and white**, each printed in one colour (white on Ink
and black, black on white) - the owner's choice; accent-blue and two-tone
(white body, black sleeves) cloths were tried and dropped, so the accent tee the drawn attendants wear on the posters is no longer
a real garment. The garment
is drawn at real size-L proportions (530mm pit to pit) and every print size
derives from `CHEST_UNITS`, so the millimetres stay honest. Soft shading is on the
*cloth*; the print stays flat (§4.2).

**Address lockup.** `jaranow-carwash-address-<way>.svg` is the sub-brand block
with a rule and `6th avenue · gwarinpa` locked under it — for vehicle panels and anything that must say *where* as well as *who*. A separate
asset, not a lockup variant: §3's 625.7 × 207 frame is fixed, so this extends to
625.7 × 314.3 and leaves the block above untouched. The address is drawn, so a
printer needs no font. Its tracking is **solved, not chosen** — the line justifies
to the block width and re-justifies if the address changes; a string too long
stops the generator rather than setting a cramped line. Only the carwash has one,
because only the carwash is a place you drive to. See §3.1.

**Book app icon.** The **one** asset using a monogram (a capital `B`) instead of the drop,
and only because the books app is an internal tool sharing a home screen with the
Jaranow app — the launcher icon matches the tile in its own sidebar. Anything
public keeps the symbol (§2.4). Treatment "Ink desk": Ink tile, a `B` in Paper
drawn on the wordmark's construction (not typed) at the face's own 14 stroke,
sized by **height** - 66% of the tile (58% on the maskable build, corners inside
the 80% safe circle). It replaced the word `BOOK`. Ink so it can't be mistaken for the blue Jaranow drop on
a home screen. Capital `B`, `O`, `K` were drawn into `gen-marks.js`'s glyph table
for the old word; only `B` is used now. The sidebar tile is
`src/book/components/BookMark.tsx`, same geometry as `gen-appicon.js`; change
both together. Do not reach for the monogram elsewhere, and do
not point the site manifests at `public/book/`. The installed name is "Book"
to match: `name`/`short_name` in `bookkeeping-manifest.json` (Android), `title`
for `/__/book` in `routes.json` (iOS reads the page title), and the
`document.title` in `Bookkeeping.tsx`.

Two builds, not interchangeable (§7.2): `any` carries the 22.37% radius,
`maskable` is square-cornered with the letter inside the 80% safe circle. Both are
authored in `vw`/`vh`, rendered **once at 1024px** and resampled with `sips`.
`sync-appicon.sh` holds the generated-name → served-path mapping; keep it in step
with the `icons` array in `public/bookkeeping-manifest.json` and `appleTouchIcon`
for `/__/book` in `src/seo/routes.json`.

## Brand positioning — core values

Jaranow sells on **attention to detail, care, convenience and integrity**.

**Marketing copy must not use price as a selling point.** Do not reintroduce:
"fixed price", "no negotiation", "no hidden charges/fees", "transparent pricing",
"X% cheaper", "cost savings", "best value", "worth every naira", or comparisons to
competitors' prices. These were stripped from every hero, feature card, FAQ,
testimonial, meta description and JSON-LD description in July 2026 — re-adding one
is a regression, not an improvement.

Prices themselves are still shown as **plain fact**, not persuasion: `/pricing` is
the reference page, and `carwash/Pricing.tsx`, `wash/PricingPlans.tsx`,
`PlanRecommendation.tsx` and WhatsApp order messages all keep their figures. The
rule is about *framing*: state the price, never argue from it. When you need a
benefit line, reach for one of the four values.

## Pricing information

**Carwash by Jaranow** — drive-in at 6th Avenue, Gwarinpa, Abuja. Pay to the
Jaranow business account after the wash.

| Service | Price | Includes |
|---|---|---|
| Exterior Wash | ₦2,000 | Body, wheels, glass |
| Full Wash | ₦3,000 | Exterior + interior cleaned |
| Vacuum Wash | ₦4,000 | Exterior + interior machine-vacuumed |

The three carwash services are listed in **five places that must stay in step**
(the A5 flyer is not one — it lists no services):
`src/components/carwash/Pricing.tsx`, `src/pages/Pricing.tsx` (`carwashOptions`),
the JSON-LD `OfferCatalog` in `src/pages/CarwashLanding.tsx`, the `washTypes`
dropdown in `src/components/carwash/BookingForm.tsx`, and `gen-pricelist.js`'s
`LISTS`. Change one, change all five.

The cards show the three everyday washes only. **Every other carwash price** -
engine wash, deep wash, buffing & polish, premium detailing, rugs - lives in
`src/data/carwashPrices.ts`, which mirrors the `pricelist-carwash` entry in
`gen-pricelist.js`'s `LISTS` (the site cannot import the generator). It renders
as the "More prices" list under the cards on `/carwash` and `/pricing`, and the
`/carwash` JSON-LD builds its extra offers from it. Change the printed sheet,
change that file. Buffing & polish (₦20,000) returned to the list in September
2026. The card grids are sized for three (`lg:grid-cols-3`) - add new services
to the list, not as a fourth card. `gen-sign.js`'s
`SERVICES` still advertises "Detailing" in buffing's old slot; confirm it is
offered before reprinting a panel.

**Laundry by Jaranow** — collected and delivered; 48-hour turnaround from pickup.

| Plan | Price | Includes | Pickups |
|---|---|---|---|
| Lite | ₦14,999/month | 2 washes, up to 12 clothes each | Tue, Sat |
| Premium | ₦24,999/month | 3 washes, up to 15 clothes each | Tue, Thu, Sat |

Custom pricing: regular items ₦700/item (shirts, trousers, dresses, skirts,
tops); special items ₦2,000/item (suits, long dresses, towels, duvet sets,
curtains).

### Not offered — do not reintroduce

- **Priority / same-day service.** Discontinued. It survived in the FAQ, the plan
  recommender and the pricing badges for a while; all references are now gone.
- **Voice ordering, app download, grocery delivery.** These belong to an unshipped
  product. The site must not imply they exist.
- **Waitlist.** The laundry service is live. `WaitlistForm` and `Products` were
  deleted.

### Copy rules

- Never state a price, turnaround or capability not confirmed above.
- Never use price as a selling point.
- Keep JSON-LD prices in sync with the visible page — they drifted once (₦15,999
  vs ₦14,999) and search results showed the wrong figure.
- The car wash is **drive-in** for individual customers. Do not describe it as
  doorstep or pickup. Laundry and rugs are collected and delivered.
- **Fleet / corporate / business / school** washing (`/business`) happens at 6th
  Avenue **or on site at the organisation's premises** - both confirmed. It is
  quoted per organisation, so that page carries no prices.
- **Rug cleaning** (`/rugs`) is collected from the door and returned, and
  **pickup and delivery are free** (confirmed by the owner, September 2026). No
  turnaround is promised - the return date is confirmed at collection. Its
  prices come from the Rug section of `src/data/carwashPrices.ts`, rendered by
  `components/rugs/RugPrices.tsx` on both `/rugs` and the Rug wash tab of
  `/pricing` - one component, so the two can't quote or book differently.
- Unverified social proof ("Trusted by 1000+ customers", "100% satisfaction
  guarantee", "follow up within 2 hours") is inherited copy — confirm before
  repeating or expanding it.

Removed from all site copy, meta and OG cards in September 2026 at the owner's
instruction — do not reintroduce:

- **"Washed by hand" / "hand car wash"** in any form, including "trained hands".
  The search phrase is "car wash in Gwarinpa", not "hand car wash".
- **"Your car is never moved" / "your keys stay with you".** No longer true.
- **"No appointment needed" / "just drive in"**, and **"no app, no account"**.
  Describe booking positively instead: book on WhatsApp or the form.
- **Car wash payment method.** The site does not say how to pay; that is handled
  at the counter.
- **"Checked before you leave" / "checked with you"** and other handover
  process lines. Say what the customer ends up with instead - "drive off in a
  clean, fresh car", "back fresh, crisp and ready to wear". (Checking with a
  customer about valuables before an interior clean is a different thing and
  stays.)

### SEO copy pattern

Each landing hero's `<h1>` is two lines via `HeroTitle` (`common/ui.tsx`): a
small kicker carrying the plain search phrase ("Car wash in Gwarinpa, Abuja",
"Laundry pickup & delivery in Abuja") and the display line carrying the voice.
Keep search phrases in kickers, eyebrows, meta and FAQ questions, where they read
naturally; keep display headlines short and unstuffed. Titles stay under 60
characters and descriptions under 160. `public/index.html`'s fallback head
mirrors the `/` entry in `routes.json`.

## Contact

- **WhatsApp orders:** `2349038622012`

  ```typescript
  const whatsappURL = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
  window.open(whatsappURL, '_blank');
  ```

- **Email:** support@jaranow.com
- **Social:** Twitter/Instagram @jara_now · Facebook /jaranow
- **Service areas:** Gwarinpa, Abuja (primary). Expanding to Lagos, Port
  Harcourt, Ibadan.

## Section links

Booking sections have stable ids - `/carwash#booking`, `/laundry#pricing`,
`/laundry#plan-recommendation`, `/rugs#pickup`, `/business#quote`, `/careers#apply` - and a URL
carrying one opens on that section (`useLandingScroll`). In-page buttons scroll
through `scrollToElement()`, which also writes the id into the address bar with
`history.replaceState` (not push, so Back still leaves the page), so the URL is
always a shareable link to what is on screen. Scroll with `scrollToElement`, not
a bare `scrollIntoView`, or the URL will not follow.

## URL parameters

`/pricing` defaults to car wash. `?service=carwash` · `?service=wash` · `?service=rugs` ·
`?service=delivery` (legacy, redirects to the car wash tab).
