"""Build clean 4-frame, 4-direction walk sheets from the Kenney urban characters.

The pack ships only three leg poses per direction and the motion is a couple of
pixels, which reads as a static sprite at 48px. This script rebuilds the cycle as
neutral -> left-step -> neutral -> right-step and bakes a one-pixel step bob into
the two step frames, so walking is visible without new art.
"""

from PIL import Image

COLS = 27
T = 16
SCALE = 3

SHEET = Image.open('apps/client/public/assets/urban/tilemap_packed.png').convert('RGBA')

# character A (green shirt) and B (red shirt / blue jeans) frame ids in the sheet
CHARS = {
    'hero_a': {
        'down': [24, 51, 78],
        'left': [23, 50, 77],
        'right': [26, 53, 80],
        'up': [25, 52, 79],
    },
    'hero_b': {
        'down': [105, 132],
        'left': [104, 131],
        'right': [107, 134],
        'up': [106, 133],
    },
}

ORDER = ['down', 'left', 'right', 'up']


def frame(idx: int) -> Image.Image:
    c, r = idx % COLS, idx // COLS
    return SHEET.crop((c * T, r * T, c * T + T, r * T + T))


def bob(img: Image.Image, dy: int = 1, dx: int = 0) -> Image.Image:
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    out.paste(img, (dx, -dy), img)
    return out


def cycle(frames: list[int]) -> list[Image.Image]:
    """neutral, step, neutral, other step - with a bob on the step frames."""
    first = frame(frames[0])
    if len(frames) >= 3:
        step_a = bob(frame(frames[1]), dy=1, dx=1)
        step_b = bob(frame(frames[2]), dy=1, dx=-1)
    else:
        step_a = bob(frame(frames[1]), dy=1, dx=1)
        step_b = bob(frame(frames[1]), dy=1, dx=-1)
    return [first, step_a, first, step_b]


for name, dirs in CHARS.items():
    sheet = Image.new('RGBA', (4 * T, 4 * T), (0, 0, 0, 0))
    for row, direction in enumerate(ORDER):
        for col, img in enumerate(cycle(dirs[direction])):
            sheet.paste(img, (col * T, row * T), img)
    sheet = sheet.resize((sheet.width * SCALE, sheet.height * SCALE), Image.NEAREST)
    out = f'apps/client/public/assets/urban/{name}_3x.png'
    sheet.save(out, optimize=True)
    print('wrote', out, sheet.size)
