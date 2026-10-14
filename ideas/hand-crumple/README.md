# hand-crumple

Builds the Home hand's crumple animation from a white-background video
(the source was `~/Downloads/download.mp4`: 1920×1080, 2.05s, arm from bottom-left
closing into a fist).

Outputs, copied to `frontend/public/images/home/`:

- `hand-open.webp` — the resting hand (first kept frame)
- `hand-crumple.webp` — every kept frame in a 5-column sprite sheet (640×599 cells)

Steps (no ffmpeg needed — macOS AVFoundation pulls the frames):

```sh
mkdir all && swift frames.swift /path/to/video.mp4 all 61   # 61 evenly spaced PNGs
python3 -m venv venv && ./venv/bin/pip install numpy scipy pillow
./venv/bin/python key.py
```

`key.py` keys out the white (alpha from the darkest channel, then un-mixes the white
from the soft edge), crops to the hand + start of the forearm (`CROP`), tones the skin
down from the video's orange toward the old hand photo (`GAIN`), flips the frames so
the arm comes in from the bottom-right, and keeps frames `FIRST..LAST` (10..44 — the
hand is still before 10 and a closed fist after 44). If you change the frame count,
grid, crop or cell size, update `HAND_FRAMES` / `HAND_COLS` / `HAND_ASPECT` /
`HAND_GRIP` in `frontend/src/pages/Home.jsx`.
