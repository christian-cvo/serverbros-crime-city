"""Compose human isometric characters from LPC (Liberated Pixel Cup) layers.

LPC sheets are a fixed 13x21 grid of 64x64 frames. Rows 8-11 hold the walk
cycle (up, left, down, right), columns 0-8 the nine steps. This script stacks a
body with hair, torso, legs and boots, crops the walk rows and writes a
4-direction sheet in the layout the Phaser scene expects
(rows: south, west, east, north).

Assets: Universal LPC Spritesheet Character Generator
(https://github.com/sanderfrenken/Universal-LPC-Spritesheet-Character-Generator)
Licensed CC-BY-SA 3.0 / GPL 3.0 - see LICENSE-lpc-attribution.csv next to the sheets.
"""

import io
import json
import os
import sys

import requests
from PIL import Image

RAW = 'https://raw.githubusercontent.com/sanderfrenken/Universal-LPC-Spritesheet-Character-Generator/master/'
CACHE = '/root/lpc-layers'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHARS_DIR = os.path.join(ROOT, 'apps/client/public/assets/iso/chars')
REGISTRY = os.path.join(ROOT, 'apps/client/src/game/data/iso-registry.json')

FRAME = 64
COLS = 13
ROWS = 21

# row indices in the LPC sheet
LPC_WALK = {'up': 8, 'left': 9, 'down': 10, 'right': 11}
# output order
OUT_ORDER = [('south', 'down'), ('west', 'left'), ('east', 'right'), ('north', 'up')]

CHARACTERS = [
    {
        'id': 'rocco',
        'label': 'Rocco',
        'layers': [
            'spritesheets/body/bodies/male/light.png',
            'spritesheets/head/heads/human/male/light.png',
            'spritesheets/legs/pants/male/blue.png',
            'spritesheets/feet/boots/male/black.png',
            'spritesheets/torso/clothes/longsleeve/laced/male/black.png',
            'spritesheets/hair/messy1/male/black.png',
        ],
    },
    {
        'id': 'vera',
        'label': 'Vera',
        'layers': [
            'spritesheets/body/bodies/female/light.png',
            'spritesheets/head/heads/human/female/light.png',
            'spritesheets/legs/pants/female/black.png',
            'spritesheets/feet/boots/female/brown.png',
            'spritesheets/torso/clothes/blouse/female/white.png',
            'spritesheets/hair/long/female/blonde.png',
        ],
    },
    {
        'id': 'milo',
        'label': 'Milo',
        'layers': [
            'spritesheets/body/bodies/male/brown.png',
            'spritesheets/head/heads/human/male/brown.png',
            'spritesheets/legs/pants/male/brown.png',
            'spritesheets/feet/boots/male/brown.png',
            'spritesheets/torso/clothes/shortsleeve/shortsleeve/male/green.png',
            'spritesheets/hair/flat_top_fade/male/black.png',
        ],
    },
    {
        'id': 'nova',
        'label': 'Nova',
        'layers': [
            'spritesheets/body/bodies/female/light.png',
            'spritesheets/head/heads/human/female/light.png',
            'spritesheets/legs/pants/female/charcoal.png',
            'spritesheets/feet/boots/female/black.png',
            'spritesheets/torso/clothes/blouse/female/purple.png',
            'spritesheets/hair/bob/adult/blue.png',
        ],
    },
]


def fetch(path: str) -> Image.Image:
    os.makedirs(CACHE, exist_ok=True)
    local = os.path.join(CACHE, path.replace('/', '_'))
    if not os.path.exists(local):
        res = requests.get(RAW + path, timeout=60)
        res.raise_for_status()
        with open(local, 'wb') as fh:
            fh.write(res.content)
    return Image.open(io.BytesIO(open(local, 'rb').read())).convert('RGBA')


def compose(layers: list[str]) -> Image.Image:
    sheet = Image.new('RGBA', (COLS * FRAME, ROWS * FRAME), (0, 0, 0, 0))
    for path in layers:
        try:
            layer = fetch(path)
        except Exception as exc:  # missing colour variant: skip the layer
            print(f'  ! skip {path} ({exc})')
            continue
        sheet.alpha_composite(layer, (0, 0))
    return sheet


def main() -> None:
    os.makedirs(CHARS_DIR, exist_ok=True)
    characters = []

    for spec in CHARACTERS:
        print('composing', spec['id'])
        sheet = compose(spec['layers'])

        frames = 9
        out = Image.new('RGBA', (frames * FRAME, 4 * FRAME), (0, 0, 0, 0))
        for row, (_, lpc_dir) in enumerate(OUT_ORDER):
            src_y = LPC_WALK[lpc_dir] * FRAME
            for col in range(frames):
                frame = sheet.crop((col * FRAME, src_y, col * FRAME + FRAME, src_y + FRAME))
                out.alpha_composite(frame, (col * FRAME, row * FRAME))

        out.save(os.path.join(CHARS_DIR, f"{spec['id']}.png"), optimize=True)

        portrait = out.crop((0, 0, FRAME, FRAME)).resize((FRAME * 3, FRAME * 3), Image.NEAREST)
        portrait.save(os.path.join(CHARS_DIR, f"{spec['id']}_portrait.png"), optimize=True)

        # height of the standing frame: the 64px cell is mostly padding
        first = out.crop((0, 0, FRAME, FRAME))
        bbox = first.getbbox()
        art_height = (bbox[3] - bbox[1]) if bbox else FRAME

        characters.append({
            'id': spec['id'],
            'sheet': f"/assets/iso/chars/{spec['id']}.png",
            'frameW': FRAME,
            'frameH': FRAME,
            'artHeight': art_height,
            'cols': frames,
            'rows': 4,
            'frames': frames,
        })

    with open(REGISTRY) as fh:
        registry = json.load(fh)
    registry['characters'] = characters
    with open(REGISTRY, 'w') as fh:
        json.dump(registry, fh, indent=2)

    # attribution (LPC requires credit)
    try:
        res = requests.get(RAW + 'ATTRIBUTION.csv', timeout=30)
        if res.ok:
            with open(os.path.join(CHARS_DIR, 'LICENSE-lpc-attribution.csv'), 'wb') as fh:
                fh.write(res.content)
    except Exception as exc:
        print('attribution download failed', exc)

    print(f'wrote {len(characters)} character sheets')


if __name__ == '__main__':
    sys.exit(main())
