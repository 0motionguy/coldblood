# torn.py <folder>   finds pictures that fit neither their neighbour before nor the one behind (a torn capture), missing pictures, and stretches where nothing moves
import os, sys
import numpy as np
from PIL import Image

d = sys.argv[1]; fs = sorted(f for f in os.listdir(d) if f.endswith('.jpg')); n = [int(f[:5]) for f in fs]
gaps = [a for a, b in zip(n, n[1:]) if b != a + 1]
im = [np.asarray(Image.open(f'{d}/{f}').convert('L').resize((96, 96)), float) for f in fs]  # (square: the upright film has one scene that is filmed across)
step = [np.abs(a - b).mean() for a, b in zip(im, im[1:])]
torn = [n[i] for i in range(1, len(im) - 1) if min(step[i - 1], step[i]) > 9 and np.abs(im[i - 1] - im[i + 1]).mean() < 0.5 * min(step[i - 1], step[i])]
still, run = [], 0
for i, s in enumerate(step + [99]):
    if s < 0.02: run += 1
    else:
        if run >= 15: still.append((round(n[i - run] / 60, 2), round(run / 60, 2)))
        run = 0
print('pictures', len(fs), 'gaps', gaps, 'torn', torn, 'nothing moves (from, seconds)', still)
print('cuts', [round(n[i + 1] / 60, 2) for i, s in enumerate(step) if s > 22])
