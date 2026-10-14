import numpy as np
from PIL import Image
from scipy import ndimage as ndi
FIRST, LAST = 10, 44           # video frames kept (of 61 over 2.05s)
# The hand and the start of the forearm only (the rest of the arm is always off-screen
# at the size it is shown), in source pixels. Mirrored afterwards, so this is the
# RIGHT-hand part of the original frame.
CROP = (580, 250, 1290, 914)
OUT_W = 640
COLS = 5
# Skin tone: per-channel gains taking the video's orange skin (mean 213/141/89) to the
# old hand photo's hue (179/128/107), scaled back up to keep the video's brightness.
GAIN = np.array([0.933, 1.01, 1.334], np.float32)
frames = []
for i in range(FIRST, LAST + 1):
    a = np.asarray(Image.open(f'all/f{i:02d}.png').convert('RGB').crop(CROP)).astype(np.float32)
    mn = a.min(2)
    alpha = np.clip((250 - mn) / 50, 0, 1)          # white→0, skin (min ≤200)→1
    hard = mn < 235
    core = ndi.binary_erosion(hard, iterations=3)
    alpha[core] = 1                                  # no see-through highlights inside
    alpha[~ndi.binary_dilation(hard, iterations=2)] = 0  # kill compression speckle
    # un-mix the white background out of the soft edge
    am = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((a - (1 - am) * 255) / am, 0, 255)
    rgb = np.clip(rgb * GAIN, 0, 255)
    rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA').transpose(Image.FLIP_LEFT_RIGHT)
    h = round(im.height * OUT_W / im.width)
    frames.append(im.resize((OUT_W, h), Image.LANCZOS))
n = len(frames); rows = -(-n // COLS)
W, H = frames[0].size
sheet = Image.new('RGBA', (W * COLS, H * rows), (0, 0, 0, 0))
for k, f in enumerate(frames):
    sheet.paste(f, ((k % COLS) * W, (k // COLS) * H))
sheet.save('hand-crumple.webp', quality=82, method=6)
frames[0].save('hand-open.webp', quality=85, method=6)
prev = Image.new('RGBA', (W * 3, H), (255, 255, 255, 255))
for j, k in enumerate([0, 20, n - 1]):
    prev.alpha_composite(frames[k], (j * W, 0))
prev.convert('RGB').save('check.png')
print(n, 'frames', (W, H), 'grid', COLS, rows, 'sheet', sheet.size)
