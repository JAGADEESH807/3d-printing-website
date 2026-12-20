#!/usr/bin/env python3
"""
Traces a charm picture into a printable "art" file for the keychain designer.

  python3 scripts/trace-charm.py --image crop.png --id lucky-cat --out public/designer/art/lucky-cat.json
  python3 scripts/trace-charm.py --grid sheet.png 4 6 0.62 --index 8 --id lucky-cat --out ...

The picture should be one charm on a white background (or a cell of a grid of charms).
Steps: cut the charm from the background, find and remove the hanging loop (its centre
becomes the keyring hole), reduce the colours to --colours clusters, snap each to the
nearest filament colour, smooth away specks thinner than --min-feature mm at print size,
and vectorise each colour into polygons (mm, centred, Y up).

Output JSON: { id, width, height, hole: {x, y} | null, text: {x, y, w, h} | null,
silhouette: [[x, y, ...flat]], layers: [{ slot: "base"|"a"|"b"|"c", label, colour, polygons }] }.
"base" is the body; a, b and c are raised details, each a separate colour slot.

Needs: pip install opencv-python-headless numpy
"""
import argparse, json, math
import cv2
import numpy as np

# Filament colours (id, hex). Keep in step with defaultColours in src/lib/designer/templates.ts.
PALETTE = [
    ("white", "#f4f4f2"), ("black", "#222222"), ("red", "#d62828"), ("orange", "#f77f00"), ("yellow", "#f6c90e"),
    ("green", "#2a9d48"), ("blue", "#1d5fd1"), ("purple", "#7b3fc4"), ("pink", "#f283b6"), ("grey", "#8d8d8d"),
    ("silk-gold", "#d4a72c"), ("silk-silver", "#c0c4c8"), ("beige", "#efd2b0"), ("brown", "#8a5a2b"),
    ("navy", "#1f2a5a"), ("sky-blue", "#6ec1f0"),
]
NAMES = {"white": "White parts", "black": "Outline", "beige": "Skin", "brown": "Brown parts"}


def hex_bgr(h):
    return (int(h[5:7], 16), int(h[3:5], 16), int(h[1:3], 16))


def to_lab(bgr):
    return cv2.cvtColor(np.uint8([[bgr]]), cv2.COLOR_BGR2LAB)[0, 0].astype(float)


PAL_LAB = [(pid, to_lab(hex_bgr(h))) for pid, h in PALETTE]


def nearest_colour(lab, allowed=None):
    best = None
    for pid, pl in PAL_LAB:
        if allowed and pid not in allowed:
            continue
        d = np.linalg.norm(lab - pl)
        if best is None or d < best[0]:
            best = (d, pid)
    return best[1]


def disk(r):
    r = max(1, int(round(r)))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def foreground(im, tol=3):
    """Background = near-white area reachable from the edges with small colour steps (follows soft shadows)."""
    h, w = im.shape[:2]
    mask = np.zeros((h + 2, w + 2), np.uint8)
    blur = cv2.GaussianBlur(im, (3, 3), 0)
    flags = 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY
    seeds = [(x, y) for x in range(0, w, 5) for y in (0, h - 1)] + [(x, y) for y in range(0, h, 5) for x in (0, w - 1)]
    for x, y in seeds:
        if mask[y + 1, x + 1] == 0 and blur[y, x].min() > 200:
            cv2.floodFill(blur, mask, (x, y), 0, (tol,) * 3, (tol,) * 3, flags)
    fg = (mask[1:-1, 1:-1] == 0).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, disk(1))
    return fg


def largest(m):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
    if n <= 1:
        return m
    i = 1 + int(np.argmax(st[1:, 4]))
    return (lab == i).astype(np.uint8)


def fill_holes(m):
    h, w = m.shape
    ff = np.pad(m, 1).copy()
    mm = np.zeros((h + 4, w + 4), np.uint8)
    cv2.floodFill(ff, mm, (0, 0), 1)
    out = m.copy()
    out[ff[1:-1, 1:-1] == 0] = 1
    return out


def grid_cell(path, cols, rows, vy, index):
    im = cv2.imread(path)
    H, W = im.shape[:2]
    r, c = divmod(index, cols)
    cw, ch = W / cols, H / rows
    cx, cy = (c + 0.5) * cw, (r + 0.5) * ch
    x0, x1 = int(max(0, cx - 0.62 * cw)), int(min(W, cx + 0.62 * cw))
    y0, y1 = int(max(0, cy - vy * ch)), int(min(H, cy + vy * ch))
    return im[y0:y1, x0:x1].copy(), (cx - x0, cy - y0)


def pick_component(fg, centre):
    n, lab, st, cen = cv2.connectedComponentsWithStats(fg)
    best, bd = None, 1e18
    for i in range(1, n):
        if st[i][4] < 2000:
            continue
        d = math.hypot(cen[i][0] - centre[0], cen[i][1] - centre[1]) - 0.02 * math.sqrt(st[i][4])
        if d < bd:
            bd, best = d, i
    return (lab == best).astype(np.uint8)


def trace(img, mask, args):
    ys, xs = np.where(mask)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    pad = 4
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    img, mask = img[y0:y1 + pad, x0:x1 + pad], mask[y0:y1 + pad, x0:x1 + pad]
    # Work at a fixed resolution: about 8 px per mm.
    maxdim = max(mask.shape)
    px_per_mm = 8.0
    scale_px = (args.size * px_per_mm) / maxdim
    img = cv2.resize(img, None, fx=scale_px, fy=scale_px, interpolation=cv2.INTER_CUBIC)
    mask = (cv2.resize(mask * 255, None, fx=scale_px, fy=scale_px, interpolation=cv2.INTER_LINEAR) > 127).astype(np.uint8)
    mask = fill_holes(largest(mask))

    # 1. The keyring hole: the white hole inside the hanging loop near the top. The loop stays
    #    in the outline; the designer cuts its own hole there with a ring around it.
    hole = None
    if not args.keep_loop:
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        rows = np.where(mask.any(axis=1))[0]
        top, bottom = rows.min(), rows.max()
        whiteish = (img.min(axis=2) > 225) & (hsv[:, :, 1] < 35) & (mask > 0)
        whiteish[int(top + 0.3 * (bottom - top)):] = False
        n, lab_, st, cen = cv2.connectedComponentsWithStats(whiteish.astype(np.uint8))
        best = None
        for i in range(1, n):
            a = st[i][4]
            r_eq = math.sqrt(a / math.pi) / px_per_mm
            if not (0.6 <= r_eq <= 2.8):
                continue
            w_, h_ = st[i][2], st[i][3]
            if a / (w_ * h_) < 0.5 or max(w_, h_) > 2.2 * min(w_, h_):
                continue
            comp = (lab_ == i).astype(np.uint8)
            ring = cv2.dilate(comp, disk(1.2 * px_per_mm)) & (1 - comp)
            ring_white = whiteish[ring > 0].mean() if ring.any() else 1
            if ring_white > 0.25:
                continue  # not enclosed by a coloured ring
            score = cen[i][1]
            if best is None or score < best[0]:
                best = (score, cen[i][0], cen[i][1])
        if best:
            hole = (best[1], best[2])
        if args.debug:
            print("hole", hole)

    # 2. Colours: flatten the shading, then k-means in Lab on the charm only.
    flat = cv2.pyrMeanShiftFiltering(img, 6, 22)
    lab = cv2.cvtColor(flat, cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    inside = mask.reshape(-1) > 0
    text_px = None
    if args.text:
        tx, ty, tw, th = [float(v) for v in args.text.split(",")]
        # Given as fractions of the charm's box (0..1, from top-left).
        H, W = mask.shape
        text_px = (int(tx * W), int(ty * H), int(tw * W), int(th * H))
    if getattr(args, "palette", None):
        # Chosen colours (body first): each pixel takes the closest one. Most accurate.
        ids = [c.strip() for c in args.palette.split(",") if c.strip()]
        labs = {pid: pl for pid, pl in PAL_LAB}
        w = np.array([0.6, 1.0, 1.0], np.float32)  # lightness matters a bit less (shading)
        pts = lab[inside] * np.array([100 / 255, 1, 1], np.float32) - np.array([0, 128, 128], np.float32)
        refs = []
        for pid in ids:
            l = labs[pid]
            refs.append(np.array([l[0] * 100 / 255, l[1] - 128, l[2] - 128], np.float32))
        dist = np.stack([(((pts - r) * w) ** 2).sum(axis=1) for r in refs])
        full = np.full(mask.size, -1, np.int32)
        full[inside] = np.argmin(dist, axis=0)
        L = full.reshape(mask.shape)
        n_col = len(ids)
    else:
        k = min(6, args.colours + 2)  # a few extra clusters; shading and small ones are merged away below
        crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 60, 0.5)
        _, labels, centres = cv2.kmeans(lab[inside], k, None, crit, 6, cv2.KMEANS_PP_CENTERS)
        full = np.full(mask.size, -1, np.int32)
        full[inside] = labels.reshape(-1)
        L = full.reshape(mask.shape)

        # Snap each cluster to a filament colour; clusters that land on the same colour merge.
        colour_of = []
        for c in centres:
            bgr = cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_LAB2BGR)[0, 0]
            colour_of.append(nearest_colour(to_lab(bgr)))
        ids = sorted(set(colour_of), key=lambda cid: -sum((L == i).sum() for i in range(k) if colour_of[i] == cid))
        L2 = np.full(mask.shape, -1, np.int32)
        for i in range(k):
            L2[L == i] = ids.index(colour_of[i])
        L = L2
        n_col = len(ids)

        # Shading: light or grey clusters that hug the outer edge are the picture's 3D shading, not paint.
        edge = (mask > 0) & (cv2.erode(mask, disk(1.4 * px_per_mm)) == 0)
        def reassign(i):
            m = L == i
            ring = (cv2.dilate(m.astype(np.uint8), disk(3)) == 1) & ~m & (L >= 0)
            vals = L[ring]
            vals = vals[vals != i]
            L[m] = np.bincount(vals, minlength=n_col).argmax() if vals.size else 0
        for i, cid in enumerate(ids):
            m = L == i
            if m.sum() and cid in ("grey", "silk-silver", "beige", "white", "silk-gold", "brown") and (m & edge).sum() / m.sum() > 0.55:
                reassign(i)
        # At most --colours colours: the smallest clusters join the closest kept colour.
        areas = [(L == i).sum() for i in range(n_col)]
        keep = sorted([i for i in range(n_col) if areas[i] > 0], key=lambda i: -areas[i])[:args.colours]
        labs = {pid: pl for pid, pl in PAL_LAB}
        for i in range(n_col):
            if areas[i] and i not in keep:
                j = min(keep, key=lambda j: np.linalg.norm(labs[ids[i]] - labs[ids[j]]))
                L[L == i] = j

    # Edge glow: pictures often have a light highlight or white sticker edge around the charm.
    # Light colours within ~1 mm of the outline (unless they are the body colour) take the
    # nearest non-light colour, so the outline stays the colour of the paint next to it.
    if getattr(args, "palette", None):
        edge_ids = ("white", "beige", "silk-silver", "grey", *(getattr(args, "edge_colours", None) or "").split(","))
        light = [i for i, cid in enumerate(ids) if i > 0 and cid in edge_ids]
        if light:
            ring = (mask > 0) & (cv2.erode(mask, disk(1.0 * px_per_mm)) == 0)
            halo = ring & np.isin(L, light)
            # Light patches that sit mostly along the edge (the charm's lit side wall in the
            # picture, often 2 mm deep at the bottom) go as a whole.
            wide = (mask > 0) & (cv2.erode(mask, disk(2.4 * px_per_mm)) == 0)
            n_, comp_, st_, _ = cv2.connectedComponentsWithStats(np.isin(L, light).astype(np.uint8))
            for j in range(1, n_):
                cm = comp_ == j
                if (cm & wide).sum() >= 0.6 * st_[j][4]:
                    halo |= cm
            for _ in range(int(3 * px_per_mm)):
                if not halo.any():
                    break
                src = (L >= 0) & ~halo
                stack = np.stack([cv2.dilate(((L == i) & src).astype(np.uint8), disk(1)) for i in range(n_col)])
                got = halo & stack.any(axis=0)
                pick = np.argmax(stack * (np.arange(n_col)[:, None, None] * 0 + 1) * np.array([0 if i in light else 1 for i in range(n_col)])[:, None, None] + stack * 0.5, axis=0)
                L[got] = pick[got]
                halo &= ~got

    # Text area becomes plain body so the customer's text can go there. The colour the
    # picture used for the letters is kept as the starting text colour.
    text_colour = None
    if text_px:
        x, y, w, h = text_px
        sub = L[y:y + h, x:x + w]
        counts = np.bincount(sub[sub >= 0], minlength=n_col)
        body_here = int(np.argmax(counts))
        counts[body_here] = 0
        text_colour = ids[int(np.argmax(counts))] if counts.any() else None
        sub[sub >= 0] = body_here

    # 3. Smooth: each pixel takes the colour that dominates around it; specks vanish.
    def smooth(L, sigma):
        stack = np.stack([cv2.GaussianBlur((L == i).astype(np.float32), (0, 0), sigma) for i in range(n_col)])
        out = np.argmax(stack, axis=0).astype(np.int32)
        out[mask == 0] = -1
        return out
    L = smooth(L, 0.9 * px_per_mm / 2.5)
    # Parts narrower than the printer can make go to the body colour (or whatever surrounds them).
    minw = args.min_feature * px_per_mm
    for _ in range(2):
        for i in range(1, n_col):
            m = (L == i).astype(np.uint8)
            kept = cv2.morphologyEx(m, cv2.MORPH_OPEN, disk(minw / 2))
            kept = m & cv2.dilate(kept, disk(1))  # keep the original edge where the part is wide enough
            lost = (m == 1) & (kept == 0)
            if lost.any():
                # Give lost pixels to the most common neighbouring colour.
                around = cv2.dilate(lost.astype(np.uint8), disk(minw))
                vals = L[(around == 1) & (~lost) & (L >= 0)]
                fill = np.bincount(vals[vals != i], minlength=n_col).argmax() if (vals != i).any() else 0
                L[lost] = fill
        # Tiny islands (under ~1.5 mm²) disappear too.
        for i in range(1, n_col):
            n, lab_, st, _ = cv2.connectedComponentsWithStats((L == i).astype(np.uint8))
            for j in range(1, n):
                if st[j][4] < 1.5 * px_per_mm ** 2:
                    comp = lab_ == j
                    ring = (cv2.dilate(comp.astype(np.uint8), disk(2)) == 1) & ~comp & (L >= 0)
                    vals = L[ring]
                    L[comp] = np.bincount(vals, minlength=n_col).argmax() if vals.size else 0
    # The body colour is the biggest area after cleaning.
    areas = [(L == i).sum() for i in range(n_col)]
    order = sorted(range(n_col), key=lambda i: -areas[i])
    if getattr(args, "palette", None):
        order = list(range(n_col))  # body is the first colour given
    order = [i for i in order if areas[i] > 0 or i == 0]

    H, W = mask.shape
    cx, cy = W / 2, H / 2
    mm = 1 / px_per_mm

    def polys(m):
        cs, hier = cv2.findContours(m.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        out = []
        for idx, c in enumerate(cs):
            if cv2.contourArea(c) < 0.5 * px_per_mm ** 2:
                continue
            a = cv2.approxPolyDP(c, 0.35, True).reshape(-1, 2)
            if len(a) < 3:
                continue
            pts = [((p[0] + 0.5 - cx) * mm, (cy - p[1] - 0.5) * mm) for p in a]
            # Signed area: outlines counter-clockwise, holes clockwise (positive fill rule).
            area2 = sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts)))
            is_hole = hier[0][idx][3] != -1
            if (area2 > 0) == is_hole:
                pts.reverse()
            out.append([round(float(v), 2) for p in pts for v in p])
        return out

    slots = ["base", "a", "b", "c"]
    layers = []
    for n, i in enumerate(order[:4]):
        cid = ids[i]
        layers.append({
            "slot": slots[n],
            "label": "Body" if n == 0 else NAMES.get(cid, f"{dict(PALETTE)[cid] and cid.replace('-', ' ').capitalize()} parts"),
            "colour": cid,
            "polygons": [] if n == 0 else polys(L == i),
        })
    out = {
        "id": args.id,
        "width": round(W * mm, 2),
        "height": round(H * mm, 2),
        "hole": None if hole is None else {"x": round(float((hole[0] - cx) * mm), 2), "y": round(float((cy - hole[1]) * mm), 2)},
        "text": None if not text_px else {
            "x": round((text_px[0] + text_px[2] / 2 - cx) * mm, 2), "y": round((cy - text_px[1] - text_px[3] / 2) * mm, 2),
            "w": round(text_px[2] * mm, 2), "h": round(text_px[3] * mm, 2)},
        "textColour": text_colour,
        "silhouette": polys(mask),
        "layers": layers,
    }
    return out, L, ids


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--image")
    p.add_argument("--grid", nargs=4, metavar=("SHEET", "COLS", "ROWS", "VY"))
    p.add_argument("--index", type=int, default=0)
    p.add_argument("--id", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--size", type=float, default=50, help="largest side in mm (before the customer's size slider)")
    p.add_argument("--colours", type=int, default=4, help="colour clusters, 2 to 4 (use 3 if the charm has customer text)")
    p.add_argument("--min-feature", type=float, default=0.8, help="narrowest raised part, mm")
    p.add_argument("--tol", type=int, default=3, help="background flood tolerance (lower if a light edge leaks)")
    p.add_argument("--text", help="area for customer text, as fractions x,y,w,h of the charm box (top-left origin)")
    p.add_argument("--palette", help="filament colour ids to use, body first (e.g. white,black,orange,red); skips automatic colours")
    p.add_argument("--edge-colours", help="extra colour ids that are only shading along the edge in this picture (e.g. navy)")
    p.add_argument("--keep-loop", action="store_true")
    p.add_argument("--debug", action="store_true")
    p.add_argument("--preview", help="write a PNG preview of the colour layers")
    args = p.parse_args()
    if args.grid:
        sheet, cols, rows, vy = args.grid
        img, centre = grid_cell(sheet, int(cols), int(rows), float(vy), args.index)
    else:
        img = cv2.imread(args.image)
        centre = (img.shape[1] / 2, img.shape[0] / 2)
    fg = foreground(img, args.tol)
    mask = fill_holes(pick_component(fg, centre))
    out, L, ids = trace(img, mask, args)
    with open(args.out, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    if args.preview:
        pal = dict(PALETTE)
        vis = np.full(L.shape + (3,), 255, np.uint8)
        for i, cid in enumerate(ids):
            vis[L == i] = hex_bgr(pal[cid])
        cv2.imwrite(args.preview, vis)
    print(args.id, "colours:", [l["colour"] for l in out["layers"]], "size:", out["width"], "x", out["height"], "hole:", out["hole"])


if __name__ == "__main__":
    main()
