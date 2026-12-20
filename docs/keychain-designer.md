# Keychain designer

Customers design a personalised keychain at `/designer`, see it in 3D, and add it to the cart. The shop gets print-ready STL and 3MF files with the order.

## How it works

| Part | Where | What it does |
| --- | --- | --- |
| Templates (data) | `src/lib/designer/templates.ts` (starters), `designer_templates` table | Shape, size, text boxes, keyring hole, decorations, fonts, colours, price. JSON, checked by `checkTemplate()` |
| Geometry engine | `src/lib/designer/engine.ts`, `shapes.ts`, `text.ts` | Builds the solid with [Manifold](https://github.com/elalish/manifold) (WebAssembly, Apache-2.0). Same code in the browser, on the server and in tests |
| Export | `src/lib/designer/exporters.ts` | Binary STL and 3MF (zipped with fflate) |
| Page | `src/app/(store)/designer/page.tsx`, `src/components/designer/*` | Occasion, template, text, font, style, colours, decorations, size; live three.js preview |
| Server | `src/lib/db/designer.ts`, `src/app/api/designer/*` | Validates, prices, saves designs, stores files privately |
| Admin | `/admin/designer` | Occasions, filament colours, template JSON editor with versions and preview |

Everything is in millimetres. The model lies on the bed (Z = 0), centred, X = width, Y = height, Z up.

### Geometry

1. The base outline (2D) gets a ring of `keyring.wall` mm around the hole, so the hole always has material.
2. Each text field is turned into outlines with opentype.js and scaled to fit its `region`, between `minSize` and `maxSize` letter height. Too small means a clear "too long" error.
3. Decorations are built from 2D shapes and placed at anchors. The raised rim follows the edge and stays clear of the hole.
4. Checks: text or decorations running into the hole or off the edge (error), strokes thinner than `minFeature` (warning), unsupported characters (error).
5. Raised mode: details are extruded `raisedHeight` mm on top, and fused 0.2 mm into the base for the single STL solid. Engraved mode: text and decorations are cut `recessDepth` mm deep (no rim).
6. The final solid must be valid (Manifold status), one piece, and have an open hole (genus ≥ 1), or it is rejected.

### Files

- **STL**: one watertight solid, mm.
- **3MF**: core spec + base materials. Each colour is its own mesh body under one parent object, tagged with its colour; slicers show them as parts and you assign a filament to each. With exactly two colours the colour-change height is also in the metadata `addicraft:colour-change-mm`. Colour support depends on the slicer; geometry and scale always load.
- **Up to 4 colours** (raised text only): body, text, decorations and rim, each chosen by the customer (`decoColour`, `rimColour` in the design; missing = same as the text). Price = `pricing.base` + `pricing.twoColour` for each extra colour (₹149 / 179 / 209 / 239 by default). Three or four colours sit side by side at the same height, so they need a multi-colour printer (e.g. AMS); the admin view says so. Engraved text stays at two colours.
- **Two colours on a single-nozzle printer**: everything above the change height is the second colour. Raised text: change at the top of the base (3 mm). Engraved text: start in the letter colour and change at the floor of the letters (2.4 mm), so the surface is the body colour and the letters show the first colour. The admin view of the designer prints the exact instruction.

Tested: every starter template, raised and engraved, one and two colours, plus 9 tricky names in all 7 fonts (`npm run test:designer`). The STL and 3MF files were also checked with lib3mf in strict mode and sliced with PrusaSlicer 2.7 CLI (all manifold, correct size). Please also open a few in your own slicer and do a test print before launch: a preview that looks right is not proof of printability.

### Starting print targets (check on your printer)

Base 3 mm, raised details 1 mm, engraving 0.6 mm, keyring hole 5 mm with a 2 mm wall, smallest stroke 0.8 mm (0.4 mm nozzle), size 36 to 62 mm. All are per-template settings.

## Adding templates

Admin > Keychain designer > **Add template (paste script)**. The "script" is the template's JSON. Only `slug`, `name`, `occasion`, `shape`, `keyring` and `textFields` are required; everything else falls back to the defaults in `templateDefaults` (`templates.ts`). "Fill in a working example" on that page gives a short one to copy.

On save the server: tidies the JSON (`normaliseTemplate`: drops keys the designer doesn't use such as `category` or `printability`, fills defaults, maps colour names like gold/navy to our ids, drops decorations that have no x/y/size), checks it (`checkTemplate`), checks the occasion and colours exist, and builds the keychain once with its default text. Any problem comes back as a list of what to fix. Each save is a new version.

The script can only use shapes, decorations and fonts that exist in code (listed on the page). A new picture (an animal, a character) is a new shape in `shapes.ts` `baseShape()` or a decoration in `DECORATIONS`; add the id to `BaseShapeType` (types.ts) and `SHAPES` (validate.ts). Shapes are drawn in a ~20 mm box with simple circles, ellipses and polygons, then fitted to `width` × `height`. Every shape must come out as one solid piece.

For built-in templates: add a `template({...})` to `defaultTemplates` in `templates.ts`, then regenerate pictures with `npx tsx tests/render-templates.mts /tmp/t.html raised` and the Playwright snippet in that file's header comment (thumbnails go in `public/designer/templates/<slug>.png`), and run `npm run test:designer`. In admin, **Add N new designs** copies built-in templates that the database doesn't have yet. Deleted templates are not brought back (their saved versions mark them as deleted).

### Picture charms (traced from a picture, up to 4 colours)

Charms that should look like a reference picture use shape type `"art"`. The picture is traced once into colour layers, stored as `public/designer/art/<id>.json` (`ArtData` in `art.ts`): a silhouette, the keyring hole position, an optional text box, and up to four layers (`base` = body, then slots `a`, `b`, `c`). Each layer is a list of flat `[x0,y0,x1,y1,...]` polygons in mm around the centre; outlines run counter-clockwise and holes clockwise. The engine scales the art to the template's `width` × `height`, cuts the keyring hole with a ring around it, and raises slots `a`/`b`/`c` by `raisedHeight` in their own colours. Customers pick each slot's colour (`artSlots` in the template: `{ "slot": "a", "label": "Hair", "default": "black" }`); price = base + `twoColour` per extra colour. Three or four colours side by side need a multi-colour printer (AMS type).

Tracing one picture (Python 3 with `pip install opencv-python-headless numpy`):

```
python3 scripts/trace-charm.py --image picture.png --id charm-my-cat --out public/designer/art/charm-my-cat.json \
  --palette white,black,orange,pink --size 48 --preview /tmp/p.png
```

- `--palette` lists filament colour ids, body first. Every pixel takes the closest one, so pick the colours you see in the picture (at most 4). This works much better than automatic colours.
- `--text x,y,w,h` (fractions of the charm box) clears an area for the customer's name and records it as the text box.
- `--min-feature 0.8` drops details thinner than 0.8 mm at print size; `--tol` adjusts background removal on a white background.
- Pictures with several charms in a grid: `--grid SHEET COLS ROWS VY --index N` (VY = share of each cell that is picture, above its label; see `--help`). The tracer keeps the piece nearest the centre, so labels under each picture are ignored.

Then add the template with `"shape": { "type": "art", "art": "charm-my-cat", "width": 48, "height": 48 }`, the `artSlots`, and the keyring at the traced hole. `scripts/charms-from-sheets.py` does all of this for Jey's two picture sheets and writes `src/lib/designer/charms.generated.ts`; it is the example to copy for another sheet. Old simple versions those charms replace are listed in `RETIRED_TEMPLATES`, and **Add new designs** in admin hides them.

**Delete** (on a template's edit page, type the slug to confirm) removes it for customers at once. Its saved versions stay, so carts and past orders that used it still open and print. To hide it for a while instead, untick "Shown to customers".

Text size: customers can shrink each text field to 40 % of the largest size that fits (`textScale`); the page shows the letter height in mm.

## API

All JSON. Errors return `{ "error": "message" }` with status 400 (bad input), 404 or 500.

| Route | Purpose |
| --- | --- |
| `GET /api/designer/occasions` | `{ occasions: [{ slug, name, emoji, sort, active }] }` |
| `GET /api/designer/templates?occasion=birthday` | `{ templates: [TemplateConfig + version], colours: [...] }` |
| `GET /api/designer/templates/[slug]` | `{ template }` |
| `POST /api/designer/designs` | Body `{ design: DesignConfig }`. Re-checks the design (options, text, and a full server-side geometry build), sets the price. Returns `{ id, token, price, summary, name }` |
| `GET /api/designer/designs/[id]?token=` | `{ design }`. Needs the design's token, or an admin session |
| `POST /api/designer/exports` | Body `{ id, token, files: [{ format: "stl" \| "3mf", size }] }`, max 20 MB each. Returns one-time upload links to the private `designer-exports` bucket |
| `POST /api/designer/exports/confirm` | Body `{ id, token, files: [{ format, size, checksum }] }`. Records files that really are in storage |

Checkout (`POST /api/checkout`) accepts cart lines with `designId` and `designToken`. The price comes from the saved design. The order line keeps `design_id` and a frozen copy of the design and template version, so the exact keychain can be rebuilt later even if the template changes. Payment rules are unchanged (Razorpay verified server-side; webhooks idempotent).

## Database and storage

Run `supabase/setup.sql` again (safe to rerun). It adds `designer_occasions`, `designer_colours`, `designer_templates`, `designer_template_versions`, `designs`, `generated_assets`, two columns on `order_items`, and the private `designer-exports` bucket. Like the rest of the site, RLS is on with no public policies: only the server (secret key) reads or writes, and it checks the design token first. Downloads use 10-minute signed links. Storage paths use design ids, never customer names.

While the designer tables are empty, the site uses the built-in starter catalogue. Admin > Keychain designer > "Copy starter catalogue to database" makes it editable.

No new environment variables.

## Hosting limits (free plans)

- Geometry runs in the customer's browser. The server check takes about 20 to 60 ms per save, well inside Vercel's limits.
- Files are small: about 100 to 300 KB (STL) and 20 to 60 KB (3MF) per design. Supabase free storage is 1 GB, so roughly 3,000 designs. Files are uploaded only when a design is added to the cart; abandoned-cart files are a candidate for a monthly clean-up.
- The WebAssembly engine is about 600 KB and the fonts about 130 KB, loaded only on the designer page.

## Licences

Manifold (Apache-2.0), opentype.js (MIT), fflate (MIT), three.js (MIT). Fonts: Fredoka, Baloo 2, Poppins, Righteous, Bebas Neue, Pacifico, Lobster, all SIL Open Font License 1.1 (commercial use allowed), see `public/designer/fonts/LICENSES.txt`.

## Not done yet

- Kannada, Hindi and other Indian scripts (need fonts plus a shaping engine).
- Customer downloads of STL/3MF (only the admin sees download buttons, so designs are printed by you).
- A visual drag-and-drop template editor (templates are edited as JSON with live preview).
