#!/usr/bin/env python3
"""
Builds the picture charms from Jey's two reference sheets:
  - traces each charm (scripts/trace-charm.py) into public/designer/art/<id>.json
  - writes src/lib/designer/charms.generated.ts with one template per charm.

  python3 scripts/charms-from-sheets.py SHEET1.png SHEET2.png [--only id,id]

SHEET1 is the 4 x 6 "Colourful 3D-Printed Charm Collection" picture, SHEET2 the
5 x 6 "Colourful Chibi Charm Collection" picture.
"""
import argparse, importlib.util, json, os, sys
from types import SimpleNamespace

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
spec = importlib.util.spec_from_file_location("trace", os.path.join(HERE, "trace-charm.py"))
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)

# (sheet, index, id, name, occasion, description, extra options)
S1, S2 = 1, 2
CHARMS = [
    (S1, 0, "star-name", "Birthday star", "birthday", "A chunky star with a name and a birthday cake.", {"vy": 0.6, "edge": "navy", "text": "0.08,0.34,0.84,0.32", "colours": 3, "label": "Name", "default": "Arjun", "palette": "yellow,navy,white"}),
    (S1, 1, "initials-heart", "Initials heart", "anniversary", "A heart with a rim and your two initials.", {"text": "0.16,0.33,0.68,0.30", "colours": 3, "label": "Initials", "default": "A & S", "palette": "red,white"}),
    (S1, 2, "grad-cap", "Graduation cap", "graduation", "A mortarboard with a gold tassel and laurel.", {"palette": "black,yellow"}),
    (S1, 3, "wedding-rings", "Wedding rings", "wedding", "Two gold rings with a diamond and a little heart.", {"palette": "yellow,white,red"}),
    (S1, 4, "ninja", "Little ninja", "characters", "A spiky-haired ninja with a red headband and mask.", {"palette": "black,beige,red,white"}),
    (S1, 5, "sorcerer", "Blindfold sorcerer", "characters", "A white-haired sorcerer with a blindfold and a peace sign.", {"palette": "black,white,beige,purple"}),
    (S1, 6, "kitsune", "Kitsune warrior", "characters", "A fox-mask warrior with a red scarf and sword.", {"palette": "white,red,black,yellow"}),
    (S1, 7, "magic-girl", "Magical girl", "characters", "A purple-haired magical girl with a star wand.", {"palette": "purple,beige,yellow,navy"}),
    (S1, 8, "calico-cat", "Calico cat", "pets", "A happy calico cat with a bell collar.", {"palette": "white,black,orange,red"}),
    (S1, 9, "puppy", "Puppy", "pets", "A smiling puppy holding a bone tag.", {"palette": "silk-gold,brown,black,pink"}),
    (S1, 10, "paw-bone", "Paw and bone", "pets", "A big paw print with a bone.", {"palette": "black,yellow,white"}),
    (S1, 11, "pet-portrait", "Pet portrait", "pets", "A golden puppy in a round frame with a bone.", {"tol": 1, "palette": "yellow,blue,silk-gold,white"}),
    (S1, 12, "dino", "Dino buddy", "characters", "A happy green dinosaur with yellow spikes.", {"palette": "green,yellow,black,red"}),
    (S1, 13, "astronaut", "Little astronaut", "characters", "A waving astronaut with a big visor and a star badge.", {"palette": "white,navy,blue,yellow"}),
    (S1, 14, "controller", "Game controller", "hobbies", "A game pad with coloured buttons.", {"palette": "black,blue,white,red"}),
    (S1, 15, "ghost", "Ghost and pumpkin", "halloween", "A cute ghost holding a jack-o'-lantern.", {"palette": "white,orange,black,purple"}),
    (S1, 16, "xmas-tree", "Christmas tree", "christmas", "A decorated tree with a star and baubles.", {"palette": "green,red,yellow,white"}),
    (S1, 17, "diya", "Diya", "diwali", "A festive oil lamp with a flame and leaf pattern.", {"palette": "red,yellow,orange,sky-blue"}),
    (S1, 18, "rakhi", "Rakhi", "raksha-bandhan", "A rakhi with a flower centre and beaded thread.", {"palette": "yellow,red,purple,white"}),
    (S1, 19, "lotus", "Lotus", "diwali", "A pink lotus with green leaves.", {"palette": "pink,yellow,green,red"}),
    (S1, 20, "nurse-heart", "Nurse heart", "general", "A heart with a stethoscope and medical cross.", {"palette": "red,white,blue,black"}),
    (S1, 21, "books-pencil", "Books and pencil", "graduation", "A stack of books with an apple and a pencil.", {"palette": "navy,white,red,yellow"}),
    (S1, 22, "cricket", "Bat and ball", "hobbies", "A cricket bat and a red ball.", {"palette": "beige,red,navy,white"}),
    (S1, 23, "camping", "Camping", "hobbies", "A tent under mountains and the sun.", {"palette": "blue,white,green,yellow"}),
    (S2, 0, "hero", "Anime hero", "characters", "A spiky-haired hero with a red headband and scarf.", {"palette": "black,beige,red,white"}),
    (S2, 1, "witch-girl", "Little witch", "characters", "A purple-haired witch with a star hat and a wink.", {"palette": "purple,beige,yellow,navy"}),
    (S2, 2, "lucky-cat", "Lucky cat", "characters", "A waving lucky cat with a bell.", {"palette": "white,black,orange,red"}),
    (S2, 3, "puppy-bandana", "Puppy with bandana", "pets", "A happy puppy with a red paw bandana.", {"palette": "silk-gold,brown,red,white"}),
    (S2, 4, "parrot", "Parrot", "pets", "A bright parrot on a branch.", {"palette": "red,yellow,blue,green"}),
    (S2, 5, "leo", "Leo zodiac", "general", "A lion face with stars and the Leo sign.", {"palette": "navy,orange,yellow,beige"}),
    (S2, 6, "hibiscus", "Hibiscus", "general", "A pink hibiscus flower with leaves.", {"palette": "pink,green,yellow,red"}),
    (S2, 7, "wedding-couple", "Wedding couple", "wedding", "A bride and groom in a heart.", {"palette": "red,black,white,beige"}),
    (S2, 8, "baby-feet", "Baby feet", "baby", "Pink and blue baby footprints with a bow.", {"palette": "white,sky-blue,pink,purple"}),
    (S2, 9, "grad-diploma", "Cap and diploma", "graduation", "A graduation cap with a rolled diploma.", {"palette": "black,yellow,white,red"}),
    (S2, 10, "books-apple", "Books and apple", "graduation", "A stack of books with an apple. For students and teachers.", {"palette": "navy,red,white,green"}),
    (S2, 11, "doctor-heart", "Doctor heart", "general", "A heart with a stethoscope and heartbeat line.", {"palette": "red,white,blue,black"}),
    (S2, 12, "engineer", "Engineer", "general", "A hard hat over a gear and spanners.", {"palette": "black,yellow,grey,white"}),
    (S2, 13, "diya-flame", "Diwali diya", "diwali", "A red diya with a tall flame.", {"palette": "red,yellow,orange,sky-blue"}),
    (S2, 14, "holi", "Holi colours", "holi", "Bowls of colour powder with a splash.", {"palette": "brown,pink,yellow,sky-blue"}),
    (S2, 15, "eid-moon", "Eid moon", "eid", "A crescent moon with a mosque and a star.", {"palette": "navy,yellow,white,green"}),
    (S2, 16, "tree-gifts", "Tree and gifts", "christmas", "A Christmas tree with presents.", {"palette": "green,red,yellow,white"}),
    (S2, 17, "pumpkin-witch", "Pumpkin witch", "halloween", "A jack-o'-lantern in a witch hat.", {"palette": "orange,black,purple,yellow"}),
    (S2, 18, "twin-hearts", "Twin hearts", "valentines", "Two hearts inside a heart.", {"palette": "red,pink,white"}),
    (S2, 19, "mom-child", "Mom and child", "mothers-day", "A mother hugging her child, with a flower.", {"palette": "pink,beige,brown,black"}),
    (S2, 20, "dad-kid", "Dad and kid", "fathers-day", "A dad hugging his child, with a heart.", {"palette": "blue,beige,black,red"}),
    (S2, 21, "cricket-stumps", "Cricket", "hobbies", "Bat, ball and stumps on the green.", {"palette": "green,beige,red,black"}),
    (S2, 22, "football", "Football crest", "hobbies", "A football on a shield with a laurel.", {"palette": "green,white,black,yellow"}),
    (S2, 23, "guitar", "Guitar", "hobbies", "A guitar with a music note.", {"palette": "black,yellow,orange,white"}),
    (S2, 24, "gamepad", "Gamepad", "hobbies", "A blue game pad with colour buttons.", {"palette": "black,blue,white,red"}),
    (S2, 25, "suitcase", "Travel suitcase", "hobbies", "A suitcase with a plane and mountains.", {"palette": "blue,yellow,white,green"}),
    (S2, 26, "tent", "Camping tent", "hobbies", "A tent between pine trees under a mountain.", {"palette": "green,yellow,blue,white"}),
    (S2, 27, "car", "Sports car", "hobbies", "A red sports car, front view.", {"palette": "red,black,white,yellow"}),
    (S2, 28, "motorbike", "Motorbike", "hobbies", "A red sports bike.", {"palette": "black,red,white,grey"}),
    (S2, 29, "star-arjun", "Name star", "birthday", "A star with your name and a little star.", {"text": "0.14,0.36,0.74,0.30", "colours": 3, "label": "Name", "default": "Arjun", "palette": "yellow,blue"}),
]
SHEETS = {S1: (4, 6, 0.8), S2: (5, 6, 0.8)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sheet1")
    ap.add_argument("sheet2")
    ap.add_argument("--only")
    ap.add_argument("--size", type=float, default=50)
    a = ap.parse_args()
    only = set(a.only.split(",")) if a.only else None
    art_dir = os.path.join(ROOT, "public/designer/art")
    os.makedirs(art_dir, exist_ok=True)
    templates = []
    for row in CHARMS:
        sheet, idx, cid, name, occ, desc = row[:6]
        opt = row[6] if len(row) > 6 else {}
        art_id = f"charm-{cid}"
        path = os.path.join(art_dir, f"{art_id}.json")
        if not only or cid in only:
            cols, rows, vy = SHEETS[sheet]
            vy = opt.get("vy", vy)  # how much of the cell around its centre to search (charms spill past the grid)
            img, centre = T.grid_cell(a.sheet1 if sheet == S1 else a.sheet2, cols, rows, vy, idx)
            fg = T.foreground(img, opt.get("tol", 3))
            mask = T.fill_holes(T.pick_component(fg, centre))
            args = SimpleNamespace(id=art_id, size=a.size, colours=opt.get("colours", 4), min_feature=0.8, text=opt.get("text"), palette=opt.get("palette"), edge_colours=opt.get("edge"), keep_loop=False, debug=False)
            out, _, _ = T.trace(img, mask, args)
            with open(path, "w") as f:
                json.dump(out, f, separators=(",", ":"))
            print(art_id, [l["colour"] for l in out["layers"]], out["hole"])
        with open(path) as f:
            out = json.load(f)
        layers = out["layers"]
        hole = out["hole"] or {"x": 0, "y": out["height"] / 2 - 2.5}
        text_fields = []
        if out.get("text"):
            tr = out["text"]
            text_fields.append({
                "id": "name", "label": opt.get("label", "Name"), "default": opt.get("default", ""), "placeholder": opt.get("default", ""),
                "maxCharacters": 10, "required": False, "region": {"x": tr["x"], "y": tr["y"], "w": tr["w"], "h": tr["h"]},
                "minSize": 3, "maxSize": round(tr["h"] * 0.8, 1), "kind": "text",
            })
        detail = out.get("textColour") or (layers[1]["colour"] if len(layers) > 1 else "black")
        templates.append({
            "slug": art_id, "name": name, "occasion": occ, "description": desc,
            "shape": {"type": "art", "art": art_id, "width": out["width"], "height": out["height"]},
            "keyring": {"diameter": 4, "x": hole["x"], "y": hole["y"], "wall": 1.8, "min": 3.5, "max": 5},
            "textFields": text_fields,
            "textModes": ["raised"],
            "raisedHeight": 0.8,
            "defaultBaseColour": layers[0]["colour"],
            "defaultDetailColour": detail,
            "artSlots": [{"slot": l["slot"], "label": l["label"], "default": l["colour"]} for l in layers[1:]],
        })
    ts = [
        "// Generated by scripts/charms-from-sheets.py from Jey's two charm pictures. Do not edit by hand:",
        "// change the list in that script and run it again.",
        'import type { TemplateConfig } from "./types";',
        "",
        "export const charmTemplates: Pick<TemplateConfig, \"slug\" | \"name\" | \"occasion\" | \"description\" | \"shape\" | \"keyring\" | \"textFields\" | \"textModes\" | \"raisedHeight\" | \"defaultBaseColour\" | \"defaultDetailColour\" | \"artSlots\">[] = " + json.dumps(templates, indent=2) + ";",
        "",
    ]
    with open(os.path.join(ROOT, "src/lib/designer/charms.generated.ts"), "w") as f:
        f.write("\n".join(ts))
    print(len(templates), "templates written")


if __name__ == "__main__":
    sys.exit(main())
