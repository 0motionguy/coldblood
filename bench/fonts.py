# A font of three signs, named as the journals' fonts name them, as small as it goes: its program in base64.
import base64
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
names = [".notdef", "C0", "onequarter", "C14"]
fb = FontBuilder(1000, isTTF=False); fb.setupGlyphOrder(names)
fb.setupCharacterMap({})
def box(x0, y0, x1, y1):
    p = T2CharStringPen(600, None); p.moveTo((x0, y0)); p.lineTo((x1, y0)); p.lineTo((x1, y1)); p.lineTo((x0, y1)); p.closePath(); return p.getCharString()
fb.setupCFF("AdvP4C4E74", {"FullName": "AdvP4C4E74"}, {".notdef": box(50, 0, 550, 700), "C0": box(50, 240, 550, 290), "onequarter": box(50, 180, 550, 350), "C14": box(100, 400, 300, 600)}, {})
fb.setupHorizontalMetrics({n: (600, 50) for n in names}); fb.setupHorizontalHeader(ascent=800, descent=-200)
open("out/font.txt", "w").write(base64.b64encode(fb.font["CFF "].compile(fb.font)).decode())
