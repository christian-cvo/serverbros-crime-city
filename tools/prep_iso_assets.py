"""Prepare the Pogi City isometric asset pack for the crime-city client.

Source: https://github.com/twofactor/pogicity-demo (MIT). Copies the tiles,
a curated building set, props, cars and the character GIFs, converts the GIF
walk cycles to spritesheets and emits a registry the Phaser scene imports.

Run from the repo root:  python3 tools/prep_iso_assets.py /root/pogicity
"""

import json
import os
import re
import shutil
import sys

from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else '/root/pogicity'
PUB = os.path.join(SRC, 'public')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'apps/client/public/assets/iso')
DATA = os.path.join(ROOT, 'apps/client/src/game/data')

# the repo draws 44x22 diamonds; grass is authored at 64x32 and is scaled down
TILES = {
    'grass': ('Tiles/1x1grass.png', (44, 22)),
    'asphalt': ('Tiles/1x1asphalt_tile.png', None),
    'pavement': ('Tiles/1x1square_tile.png', None),
    'sidewalk': ('Tiles/1x1asphalt.png', (44, 22)),
}

BUILDINGS = [
    # residential
    'Building/residential/2x2english_townhouse',
    'Building/residential/2x2limestone',
    'Building/residential/2x2yellow_apartments',
    'Building/residential/2x2sf_marina_house',
    'Building/residential/2x2strange_townhouse',
    'Building/residential/2x3brownstone',
    'Building/residential/2x3sf_victorian',
    'Building/residential/2x3blue_painted_lady',
    'Building/residential/2x3leafy_apartments',
    'Building/residential/2x3small_rowhouses',
    'Building/residential/3x2brick',
    'Building/residential/3x2limestones',
    'Building/residential/3x2leafy_apartments',
    'Building/residential/3x3romanesque_duplex',
    'Building/residential/3x3building',
    'Building/residential/3x380s_small_apartment_building',
    # commercial
    'Building/commercial/2x2checkers',
    'Building/commercial/2x2dunkin',
    'Building/commercial/2x2martini_bar',
    'Building/commercial/2x2popeyes',
    'Building/commercial/3x2promptlayer_office',
    'Building/commercial/3x4general_intelligence_office',
    'Building/commercial/4x4bookstore',
    # civic / landmark
    'Building/civic/6x3private_school',
    'Building/landmark/4x4hp_house',
    'Building/landmark/6x6church',
    'Building/landmark/6x6internet_archive',
    'Building/landmark/6x3carnagie_mansion',
]

PROPS = [
    'Props/1x1tree1.png',
    'Props/1x1tree2.png',
    'Props/1x1tree3.png',
    'Props/1x1tree4.png',
    'Props/1x1pine_1.png',
    'Props/1x1flowerbush.png',
    'Props/1x1park_table.png',
]

CARS = ['cars/taxi', 'cars/jeep']

DIRS = ['south', 'west', 'east', 'north']
CAR_DIRS = {'s': 'south', 'w': 'west', 'e': 'east', 'n': 'north'}

BUILD_SIZE = 512  # keep the authoring resolution: the art is only ~40px of the canvas


def ensure(path):
    os.makedirs(path, exist_ok=True)
    return path


def copy_scaled(src, dst, size=None):
    im = Image.open(src).convert('RGBA')
    if size and im.width > size:
        im = im.resize((size, size), Image.LANCZOS)
    im.save(dst, optimize=True)


def main():
    for sub in ('tiles', 'buildings', 'props', 'cars', 'chars'):
        ensure(os.path.join(OUT, sub))
    ensure(DATA)

    # ---- tiles: keep native 64x32 diamonds
    tiles = {}
    for key, (rel, size) in TILES.items():
        dst = os.path.join(OUT, 'tiles', f'{key}.png')
        src = os.path.join(PUB, rel)
        if size:
            Image.open(src).convert('RGBA').resize(size, Image.NEAREST).save(dst, optimize=True)
        else:
            copy_scaled(src, dst)
        tiles[key] = f'/assets/iso/tiles/{key}.png'

    # ---- buildings: filename carries footprint, name and direction
    buildings = {}
    for rel in BUILDINGS:
        folder = os.path.join(PUB, os.path.dirname(rel))
        base = os.path.basename(rel)
        for fname in sorted(os.listdir(folder)):
            m = re.match(r'^(\d+)x(\d+)([a-z0-9_]+?)_?(south|west|east|north)?\.png$', fname)
            if not m:
                continue
            w, h, name, direction = m.groups()
            if f'{w}x{h}{name}' != base:
                continue
            direction = direction or 'south'
            bid = re.sub(r'[^a-z0-9]+', '_', f'{w}x{h}_{name}').strip('_')
            out = os.path.join(OUT, 'buildings', f'{bid}_{direction}.png')
            copy_scaled(os.path.join(folder, fname), out, BUILD_SIZE)
            entry = buildings.setdefault(bid, {
                'id': bid,
                'name': name.replace('_', ' '),
                'w': int(w),
                'h': int(h),
                'sprites': {},
            })
            entry['sprites'][direction] = f'/assets/iso/buildings/{bid}_{direction}.png'

    # ---- props
    props = []
    for rel in PROPS:
        fname = os.path.basename(rel)
        pid = re.sub(r'[^a-z0-9]+', '_', os.path.splitext(fname)[0]).strip('_')
        dst = os.path.join(OUT, 'props', f'{pid}.png')
        copy_scaled(os.path.join(PUB, rel), dst, BUILD_SIZE)
        props.append({'id': pid, 'sprite': f'/assets/iso/props/{pid}.png'})

    # ---- cars: <name><s|w|e|n>.png
    cars = {}
    for rel in CARS:
        folder = os.path.dirname(os.path.join(PUB, rel))
        stem = os.path.basename(rel)
        for fname in sorted(os.listdir(folder)):
            name, ext = os.path.splitext(fname)
            if ext != '.png' or not name.startswith(stem):
                continue
            suffix = name[len(stem):]
            if suffix not in CAR_DIRS:
                continue
            cid = stem
            out = os.path.join(OUT, 'cars', f'{cid}_{CAR_DIRS[suffix]}.png')
            copy_scaled(os.path.join(folder, fname), out)
            entry = cars.setdefault(cid, {'id': cid, 'sprites': {}})
            entry['sprites'][CAR_DIRS[suffix]] = f'/assets/iso/cars/{cid}_{CAR_DIRS[suffix]}.png'

    # ---- characters: GIF walk cycles -> 4x31 sprite sheets
    characters = []
    for name in ('apple', 'banana'):
        files = {}
        for d in ('south', 'west', 'east', 'north'):
            path = os.path.join(PUB, 'Characters', f'{name}walk{d}.gif')
            if os.path.exists(path):
                files[d] = path
        if not files:
            continue

        frames = {}
        for d, path in files.items():
            gif = Image.open(path)
            buf = []
            try:
                while True:
                    buf.append(gif.copy().convert('RGBA'))
                    gif.seek(gif.tell() + 1)
            except EOFError:
                pass
            frames[d] = buf

        cell_w = max(f.width for buf in frames.values() for f in buf)
        cell_h = max(f.height for buf in frames.values() for f in buf)
        cols = max(len(buf) for buf in frames.values())
        rows = len(DIRS)

        sheet = Image.new('RGBA', (cols * cell_w, rows * cell_h), (0, 0, 0, 0))
        for row, d in enumerate(DIRS):
            buf = frames.get(d) or frames['south']
            for col, frame in enumerate(buf):
                # align the feet: bottom-centre of every frame
                x = col * cell_w + (cell_w - frame.width) // 2
                y = row * cell_h + (cell_h - frame.height)
                sheet.paste(frame, (x, y), frame)

        out = os.path.join(OUT, 'chars', f'{name}.png')
        sheet.save(out, optimize=True)

        # standing frame as a ready portrait (no CSS sheet maths needed)
        portrait = sheet.crop((0, 0, cell_w, cell_h)).resize((cell_w * 4, cell_h * 4), Image.NEAREST)
        portrait.save(os.path.join(OUT, 'chars', f'{name}_portrait.png'), optimize=True)
        characters.append({
            'id': name,
            'sheet': f'/assets/iso/chars/{name}.png',
            'frameW': cell_w,
            'frameH': cell_h,
            'cols': cols,
            'rows': rows,
            'frames': len(frames['south']),
        })

    # characters are produced by prep_lpc_characters.py; keep them when present
    existing_chars = []
    reg_path = os.path.join(DATA, 'iso-registry.json')
    if os.path.exists(reg_path):
        try:
            with open(reg_path) as fh:
                existing_chars = json.load(fh).get('characters', [])
        except Exception:
            existing_chars = []

    registry = {
        'tileWidth': 44,
        'tileHeight': 22,
        'artTileWidth': 44,
        'tiles': tiles,
        'buildings': list(buildings.values()),
        'props': props,
        'cars': list(cars.values()),
        'characters': existing_chars or characters,
    }
    with open(os.path.join(DATA, 'iso-registry.json'), 'w') as fh:
        json.dump(registry, fh, indent=2)

    print(f'tiles={len(tiles)} buildings={len(buildings)} props={len(props)} cars={len(cars)} chars={len(characters)}')
    for c in characters:
        print('  char', c['id'], c['frameW'], 'x', c['frameH'], c['cols'], 'cols', c['frames'], 'frames')


if __name__ == '__main__':
    main()
