#!/usr/bin/env python3
"""
Builds the Volume 3 and Volume 4 picture charms from Jey's two "3D Keychain Collection" pictures.

  python3 scripts/charms-v34.py CROPS_DIR [--only id,id]

CROPS_DIR holds one PNG per charm, named <name>.png (cut from the two pictures with
segment-grid.py, kept in the project files under keychains/crops/). Writes
public/designer/art/v3-*.json / v4-*.json and src/lib/designer/charms-v34.generated.ts.

Brand logos, club crests and IPL team badges from Volume 4 are left out on purpose, and the
player names on the shirts become the customer's own text: those can't be sold without a licence.
"""
import argparse, importlib.util, json, os, sys
from types import SimpleNamespace
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
spec = importlib.util.spec_from_file_location("trace", os.path.join(HERE, "trace-charm.py"))
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)

V4 = {"base": 179, "twoColour": 40}
# (volume, name in CROPS_DIR, display name, occasion, description, palette (body first), extra options)
CHARMS = [
    (3, "anime-pirate", "Straw-hat pirate", "characters", "A grinning pirate boy in a straw hat.", "black,yellow,beige,red", {}),
    (3, "ninja-hero", "Ninja hero", "characters", "A blond ninja with a headband and whisker marks.", "black,yellow,beige,orange", {}),
    (3, "saiyan-hero", "Saiyan hero", "characters", "A spiky-haired fighter in an orange gi.", "black,beige,orange,blue", {}),
    (3, "robot-cat", "Robot cat", "characters", "A round blue robot cat with a red nose and a bell.", "black,blue,white,red", {}),
    (3, "electric-pet", "Electric pet", "characters", "A winking yellow electric creature with red cheeks.", "black,yellow,red,white", {}),
    (3, "web-hero", "Web hero", "characters", "A red web-pattern hero mask.", "black,red,white", {}),
    (3, "armoured-hero", "Iron hero", "characters", "A red and gold armoured helmet.", "black,red,yellow,white", {}),
    (3, "space-trooper", "Space trooper", "characters", "A white space trooper helmet.", "black,white,grey", {}),
    (3, "panda", "Panda", "characters", "A panda hugging bamboo.", "black,white,green,grey", {}),
    (3, "husky", "Husky", "pets", "A husky with its tongue out.", "black,grey,white,pink", {}),
    (3, "bunny", "Bunny", "characters", "A bunny holding a carrot.", "black,white,pink,orange", {}),
    (3, "elephant", "Elephant", "characters", "A baby elephant with pink ears.", "black,grey,pink,white", {}),
    (3, "peacock", "Peacock", "general", "A peacock with its tail fanned out.", "black,blue,green,yellow", {}),
    (3, "unicorn", "Unicorn", "characters", "A unicorn with a rainbow mane.", "black,white,pink,purple", {}),
    (3, "owl", "Owl", "characters", "A round owl with big eyes.", "black,orange,yellow,white", {}),
    (3, "koala", "Koala", "characters", "A koala on a branch.", "black,grey,white,brown", {}),
    (3, "birthday-cake", "Birthday cake", "birthday", "A two-tier cake with candles.", "black,pink,beige,yellow", {}),
    (3, "party-balloons", "Party balloons", "birthday", "A pink and a yellow balloon.", "black,pink,yellow,white", {}),
    (3, "gift-box", "Gift box", "birthday", "A red present with a gold bow.", "black,red,yellow,white", {}),
    (3, "royal-crown", "Royal crown", "general", "A gold crown with a red gem. For your prince or princess.", "black,yellow,red,white", {}),
    (3, "cupcake", "Cupcake", "birthday", "A cupcake with sprinkles and a cherry.", "black,white,yellow,red", {}),
    (3, "birthday-number", "Birthday number one", "birthday", "A big number 1 with a crown and stars.", "black,yellow,purple,white", {}),
    (3, "party-hat", "Party hat", "birthday", "A purple party hat with stars.", "black,purple,yellow,white", {}),
    (3, "bestie-heart", "Bestie heart", "friendship", "A heart with a word for your best friend.", "red,white,black", {"text": "0.10,0.22,0.80,0.44", "colours": 3, "label": "Word", "default": "Bestie"}),
    (3, "diya", "Festive diya", "diwali", "A red and gold diya with a flame.", "black,red,yellow,orange", {}),
    (3, "ganesha", "Ganesha", "devotional", "A golden Ganesha.", "black,orange,yellow,red", {}),
    (3, "trident", "Trishul", "devotional", "Shiva's trishul with a damru.", "black,yellow,orange,white", {}),
    (3, "om-symbol", "Om", "devotional", "Om in a red and gold medallion.", "black,red,yellow,orange", {}),
    (3, "lotus", "Pink lotus", "diwali", "A layered pink lotus.", "black,pink,green,yellow", {}),
    (3, "eid-moon", "Eid moon and mosque", "eid", "A crescent moon around a mosque with stars.", "black,yellow,navy,white", {}),
    (3, "khanda", "Khanda", "devotional", "A golden khanda.", "black,yellow,orange", {}),
    (3, "cross", "Cross", "devotional", "A golden cross with rays.", "black,yellow,beige,orange", {}),
    (3, "doctor", "Doctor coat", "general", "A doctor's coat with a stethoscope.", "black,white,sky-blue,grey", {}),
    (3, "chef", "Chef", "general", "A chef's hat and moustache.", "black,white,beige,brown", {}),
    (3, "photographer", "Camera", "hobbies", "A camera for photographers.", "black,grey,blue,white", {}),
    (3, "gamer", "Gamer", "hobbies", "A purple game pad with coloured buttons.", "black,purple,white,yellow", {}),
    (3, "basketball", "Basketball", "hobbies", "A basketball.", "black,orange", {}),
    (3, "cricket", "Cricket bat", "hobbies", "A cricket bat and ball.", "black,beige,red,blue", {}),
    (3, "hiker", "Hiker", "hobbies", "Snowy mountains and pine trees.", "black,green,sky-blue,white", {}),
    (3, "camping", "Camping", "hobbies", "A tent under the stars.", "black,navy,yellow,green", {}),
    (3, "coffee", "Coffee lover", "general", "A cup of coffee with a heart.", "black,white,brown,beige", {}),
    (3, "pizza", "Pizza", "general", "A slice of pizza.", "black,yellow,red,orange", {}),
    (3, "burger", "Burger", "general", "A cheeseburger.", "black,orange,brown,green", {}),
    (3, "movie-buff", "Movie buff", "hobbies", "A film clapper with a play button.", "black,white,red", {}),
    (3, "music-lover", "Music lover", "hobbies", "Headphones with a music note.", "black,blue,yellow,sky-blue", {}),
    (3, "traveller", "Traveller", "hobbies", "A plane flying around the globe.", "black,blue,green,white", {}),
    (3, "gemini", "Gemini zodiac", "general", "The Gemini sign with stars.", "black,navy,yellow,white", {}),
    (3, "pet-name", "Pet name paw", "pets", "A paw with a bone and your pet's name.", "yellow,orange,black", {"text": "0.14,0.37,0.72,0.33", "colours": 3, "label": "Pet's name", "default": "Rocky"}),
    (4, "messi", "Number 10 striped jersey", "sports-fans", "A sky-blue and white striped number 10 jersey.", "white,sky-blue,black", {"pricing": V4, "id": "jersey-10-stripes", "text": "0.20,0.51,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "ARJUN"}),
    (4, "ronaldo", "Number 7 red jersey", "sports-fans", "A red number 7 jersey.", "red,white,black", {"pricing": V4, "id": "jersey-7-red", "text": "0.20,0.51,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "KABIR"}),
    (4, "neymar", "Number 10 yellow jersey", "sports-fans", "A yellow and green number 10 jersey.", "yellow,green,black", {"pricing": V4, "id": "jersey-10-yellow", "text": "0.20,0.56,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "ROHAN"}),
    (4, "mbappe", "Number 7 navy jersey", "sports-fans", "A navy number 7 jersey.", "navy,white,black", {"pricing": V4, "id": "jersey-7-navy", "text": "0.20,0.52,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "AISHA"}),
    (4, "haaland", "Number 9 sky-blue jersey", "sports-fans", "A sky-blue number 9 jersey.", "sky-blue,white,black", {"pricing": V4, "id": "jersey-9-sky", "text": "0.20,0.56,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "DEV"}),
    (4, "bellingham", "Number 5 white jersey", "sports-fans", "A white number 5 jersey.", "white,black,brown", {"pricing": V4, "id": "jersey-5-white", "text": "0.20,0.60,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "VIKRAM"}),
    (4, "salah", "Number 11 red jersey", "sports-fans", "A red number 11 jersey.", "red,white,black", {"pricing": V4, "id": "jersey-11-red", "text": "0.20,0.58,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "ISHAAN"}),
    (4, "vinicius-jr", "Number 7 white jersey", "sports-fans", "A white number 7 jersey.", "white,black,brown", {"pricing": V4, "id": "jersey-7-white", "text": "0.20,0.56,0.62,0.16", "colours": 3, "label": "Name on shirt", "default": "ZARA"}),
    (4, "virat-kohli", "Cricketer in blue cap", "sports-fans", "A bearded cricketer in a blue cap.", "black,blue,beige,white", {"pricing": V4, "id": "cricketer-blue-cap"}),
    (4, "rohit-sharma", "Cricketer with beard", "sports-fans", "A cricketer in a blue cap with a full beard.", "black,blue,beige,white", {"pricing": V4, "id": "cricketer-beard"}),
    (4, "ms-dhoni", "Cricketer in yellow cap", "sports-fans", "A cricketer in a yellow cap.", "black,yellow,beige,blue", {"pricing": V4, "id": "cricketer-yellow-cap"}),
    (4, "sachin-tendulkar", "Curly-haired cricketer", "sports-fans", "A smiling curly-haired cricketer.", "black,beige,blue,brown", {"pricing": V4, "id": "cricketer-curly-hair"}),
    (4, "ab-de-villiers", "Bearded cricketer", "sports-fans", "A cricketer with short hair and a beard.", "black,beige,white,blue", {"pricing": V4, "id": "cricketer-short-hair"}),
    (4, "hardik-pandya", "Cricketer in sunglasses", "sports-fans", "A cricketer with sunglasses.", "black,beige,blue,sky-blue", {"pricing": V4, "id": "cricketer-sunglasses"}),
    (4, "jasprit-bumrah", "Fast bowler", "sports-fans", "A smiling bearded cricketer.", "black,beige,blue,white", {"pricing": V4, "id": "fast-bowler"}),
    (4, "kl-rahul", "Cricketer in blue", "sports-fans", "A cricketer in a blue cap and jersey.", "black,blue,beige,white", {"pricing": V4, "id": "cricketer-blue"}),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("crops")
    ap.add_argument("--only")
    ap.add_argument("--size", type=float, default=48)
    a = ap.parse_args()
    only = set(a.only.split(",")) if a.only else None
    art_dir = os.path.join(ROOT, "public/designer/art")
    os.makedirs(art_dir, exist_ok=True)
    templates = []
    for vol, name, title, occ, desc, palette, opt in CHARMS:
        art_id = f"v{vol}-{opt.get('id', name)}"
        path = os.path.join(art_dir, f"{art_id}.json")
        if not only or name in only:
            img = cv2.imread(os.path.join(a.crops, f"{name}.png"))
            centre = (img.shape[1] / 2, img.shape[0] / 2)
            fg = T.foreground(img, opt.get("tol", 3))
            mask = T.fill_holes(T.pick_component(fg, centre))
            args = SimpleNamespace(id=art_id, size=a.size, colours=opt.get("colours", 4), min_feature=0.8, text=opt.get("text"), palette=palette, keep_loop=False, debug=False)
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
        t = {
            "slug": art_id, "name": title, "occasion": occ, "description": desc,
            "shape": {"type": "art", "art": art_id, "width": out["width"], "height": out["height"]},
            "keyring": {"diameter": 4, "x": hole["x"], "y": hole["y"], "wall": 1.8, "min": 3.5, "max": 5},
            "textFields": text_fields,
            "textModes": ["raised"],
            "raisedHeight": 0.8,
            "defaultBaseColour": layers[0]["colour"],
            "defaultDetailColour": detail,
            "artSlots": [{"slot": l["slot"], "label": l["label"], "default": l["colour"]} for l in layers[1:]],
        }
        if "pricing" in opt:
            t["pricing"] = opt["pricing"]
        templates.append(t)
    ts = [
        "// Generated by scripts/charms-v34.py from Jey's Volume 3 and 4 pictures. Do not edit by hand:",
        "// change the list in that script and run it again.",
        'import type { TemplateConfig } from "./types";',
        "",
        "export const charmTemplatesV34: (Pick<TemplateConfig, \"slug\" | \"name\" | \"occasion\" | \"description\" | \"shape\" | \"keyring\" | \"textFields\" | \"textModes\" | \"raisedHeight\" | \"defaultBaseColour\" | \"defaultDetailColour\" | \"artSlots\"> & Partial<Pick<TemplateConfig, \"pricing\">>)[] = " + json.dumps(templates, indent=2) + ";",
        "",
    ]
    with open(os.path.join(ROOT, "src/lib/designer/charms-v34.generated.ts"), "w") as f:
        f.write("\n".join(ts))
    print(len(templates), "templates written")


if __name__ == "__main__":
    sys.exit(main())
