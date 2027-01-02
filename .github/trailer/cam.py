# cam.py <from> <to> <wide|tall>   a camera over the flat scenes: they are filmed at twice the size, and it flies over the page in perspective, close to what happens.
# A pose: the second, the point of the page it looks at (x and y of 1280 by 720, or of 405 by 720 upright), how near, and how the page leans (to the side, back, and round), in degrees
import os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np

B = lambda n: 6.42 + n * 0.4
io = lambda k: k * k * (3 - 2 * k)
o5 = lambda k: 1 - (1 - k) ** 5
go = lambda k: 1 - (1 - k) ** 4 * (1 + 4 * k)  # (starts from rest, is soon fast, and has a long end: no camera here ever jumps)
li = lambda k: k
WIDE = {
    'table': [(17.62, 634, 364, 1.04, -10, 7, 1.1, None), (19.3, 644, 364, 1.07, 7, 4, -0.8, io), (20.82, 640, 362, 1.09, 0, 0, 0, io)],
    'spine': [(20.82, 790, 335, 1.35, -12, 5, 1, None), (21.0, 785, 335, 1.35, -12, 5, 1, io), (21.95, 500, 335, 1.35, 11, 5, -1, io), (22.55, 640, 364, 1.07, 0, 0, 0, go), (24.02, 640, 366, 1.1, 0, 0, 0, io)],
    'race': [(24.02, 636, 364, 1.02, -8, 6, 0.8, None), (26.9, 642, 364, 1.05, 8, 5, -0.7, io), (27.9, 640, 362, 1.03, 0, 0, 0, go), (28.82, 640, 362, 1.05, 0, 0, 0, io)],
    'agents': [(28.82, 640, 360, 1.0, 0, 0, 0, None), (32.82, 640, 360, 1.0, 0, 0, 0, io)],
    'seal': [(32.82, 640, 360, 1.0, 0, 0, 0, None), (36.82, 640, 360, 1.0, 0, 0, 0, io)],
}
TALL = {
    'table': [(17.62, 202, 362, 1.0, -8, 5, 1, None), (19.3, 203, 362, 1.01, 6, 4, -0.7, io), (20.82, 202, 361, 1.02, 0, 0, 0, io)],
    'race': [(24.02, 202, 362, 1.0, -7, 5, 0.8, None), (26.9, 203, 362, 1.01, 6, 4, -0.6, io), (27.9, 202, 361, 1.0, 0, 0, 0, go), (28.82, 202, 361, 1.01, 0, 0, 0, io)],
    'agents': [(28.82, 202.5, 360, 1.0, 0, 0, 0, None), (32.82, 202.5, 360, 1.0, 0, 0, 0, io)],
    'seal': [(32.82, 202.5, 360, 1.0, 0, 0, 0, None), (36.82, 202.5, 360, 1.0, 0, 0, 0, io)],
    # (the vessel lies across: here the wide picture is flown along, upright)
    'spine': [(20.82, 1010, 372, 1.12, -11, 4, 1, None), (21.05, 1000, 372, 1.12, -11, 4, 1, io), (22.3, 470, 372, 1.12, 9, 4, -1, io), (24.02, 590, 372, 1.1, -3, 1, 0, io)],
}
SHAKES = [(20.82, 0.5), (24.02, 0.6), (27.22, 1.2), (28.82, 0.4), (32.82, 0.4), (35.22, 0.7)]


def pose(keys, t):
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            k = b[7](min(1, max(0, (t - a[0]) / (b[0] - a[0]))))
            return [x + (y - x) * k for x, y in zip(a[1:7], b[1:7])]
    return list(keys[-1][1:7])


def homography(p, W, H, ow, oh, sw):
    cx, cy, zoom, yaw, pitch, roll = p
    y, q, r = np.radians([yaw, pitch, roll])
    R = np.array([[np.cos(r), -np.sin(r), 0], [np.sin(r), np.cos(r), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, np.cos(q), -np.sin(q)], [0, np.sin(q), np.cos(q)]]) @ np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    f, s = 1500.0, oh / H
    src, dst = [], []
    for u, v in ((-300, -200), (300, -200), (300, 200), (-300, 200)):
        X, Y, Z = R @ np.array([u, v, 0.0])
        d = f / (f + Z * zoom)
        src.append(((cx + u) * sw / W, (cy + v) * sw / W)); dst.append((ow / 2 + X * zoom * s * d, oh / 2 + Y * zoom * s * d))
    return cv2.getPerspectiveTransform(np.float32(src), np.float32(dst))


def inside(M, ow, oh, sw, sh):
    c = cv2.perspectiveTransform(np.float32([[[0, 0], [ow, 0], [ow, oh], [0, oh]]]), np.linalg.inv(M))[0]
    return max(0, -c[:, 0].min(), -c[:, 1].min(), c[:, 0].max() - sw, c[:, 1].max() - sh), c


def placed(name, shape, t, W, H, ow, oh, sw, sh):
    """Where the eye stands at a moment, and how often it had to step nearer so that the edge of the page is not seen."""
    p = pose((WIDE if shape == 'wide' else TALL)[name], t)
    for at, much in SHAKES:
        d = t - at
        if 0 <= d < 0.5:
            k = much * np.exp(-d * 11); p[0] += np.sin(d * 131) * 7 * k; p[1] += np.cos(d * 97) * 5 * k; p[5] += np.sin(d * 77) * 0.7 * k
    for i in range(4000):
        M = homography(p, W, H, ow, oh, sw); out, _ = inside(M, ow, oh, sw, sh)
        if out <= (40 if name == 'spine' else 110 if name in ('table', 'race') else 0.5): break  # (there the margin is night, and may go on a little)
        p[2] *= 1.0005; p[0] += (W / 2 - p[0]) * 0.0025; p[1] += (H / 2 - p[1]) * 0.0025  # (small steps, or the picture trembles)
    return M, p[2], i


def one(job):
    f, a, b, shape, name = job
    t = int(f[:5]) / 60
    im = cv2.imread(f'{a}/{f}'); sh, sw = im.shape[:2]
    W, H = (1280, 720) if sw > sh else (405, 720)
    ow, oh = (1920, 1080) if shape == 'wide' else (1080, 1920)
    M, near, i = placed(name, shape, t, W, H, ow, oh, sw, sh)
    half = near < 1.35 and sw >= 1.9 * ow  # (smaller than it was filmed: first halved, so that small letters do not glitter)
    src = cv2.resize(im, (sw // 2, sh // 2), interpolation=cv2.INTER_AREA) if half else im
    view = lambda M: cv2.warpPerspective(src, M @ np.diag([2.0, 2.0, 1.0]) if half else M, (ow, oh), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # what the shutter sees while the eye moves: the way of a picture's corners and middle, in steps of three points
    last = (WIDE if shape == 'wide' else TALL)[name][-1][0]; then = placed(name, shape, min(last, t + 0.9 / 60), W, H, ow, oh, sw, sh)[0]
    at = np.float32([[[0, 0], [ow, 0], [ow, oh], [0, oh], [ow / 2, oh / 2]]]); page = cv2.perspectiveTransform(at, np.linalg.inv(M))
    way = np.abs(cv2.perspectiveTransform(page, then) - at).max(); n = int(min(72, np.ceil(way / 1.2)))
    if n <= 2 or any(0 <= t - x < 0.12 for x, _ in SHAKES): big = view(M)
    else:
        sum_ = np.zeros((oh, ow, 3), np.float32)
        for k in range(n): sum_ += view(placed(name, shape, min(last, t + 0.9 / 60 * k / n), W, H, ow, oh, sw, sh)[0]).astype(np.float32) ** 2  # (light adds up, not the numbers of a picture)
        big = np.sqrt(sum_ / n).round().astype(np.uint8)
        if name == 'spine':  # (what is written there goes with the eye: only the vessel and its labels are swept)
            band = np.zeros((src.shape[0], 1), np.float32); u = src.shape[0] / H; band[round(268 * u):round(592 * u)] = 1; band = np.repeat(cv2.GaussianBlur(band, (1, 2 * round(9 * u) + 1), 0), src.shape[1], axis=1)
            keep = cv2.warpPerspective(band, M @ np.diag([2.0, 2.0, 1.0]) if half else M, (ow, oh), borderMode=cv2.BORDER_REPLICATE)[:, :, None]; big = (big * keep + view(M) * (1 - keep)).round().astype(np.uint8)
    cv2.imwrite(f'{b}/{f}', big, [cv2.IMWRITE_JPEG_QUALITY, 96])
    return i


if __name__ == '__main__':
    a, b, shape = sys.argv[1:4]; os.makedirs(b, exist_ok=True); keys = WIDE if shape == 'wide' else TALL
    jobs = [(f, a, b, shape, n) for f in sorted(os.listdir(a)) for n, k in keys.items() if round(k[0][0] * 60) <= int(f[:5]) < round(k[-1][0] * 60)]
    with ProcessPoolExecutor() as ex: pushed = list(ex.map(one, jobs, chunksize=8))
    worst = {}
    for j, p in zip(jobs, pushed): worst[j[4]] = max(worst.get(j[4], 0), p)
    print('flown over', len(jobs), 'pictures; steps to keep the edge out of sight, at most:', worst)
