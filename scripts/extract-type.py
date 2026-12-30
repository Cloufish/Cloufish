#!/usr/bin/env python3
"""Turns the fonts into data/type.json: letter outlines, widths and kerning.

GitHub shows SVGs as plain images, and an image cannot load a web font. So the page's text is
drawn as outlines, taken from this file. You only need to run this again to change the fonts:

    npm install @fontsource/im-fell-great-primer @fontsource/alegreya-sans
    pip install fonttools brotli uharfbuzz
    python3 scripts/extract-type.py
"""
import io, json, pathlib
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = ROOT / "node_modules/@fontsource"
FACES = {
    "roman": ["im-fell-great-primer/files/im-fell-great-primer-latin-400-normal.woff2"],
    "italic": ["im-fell-great-primer/files/im-fell-great-primer-latin-400-italic.woff2"],
    "sans": ["alegreya-sans/files/alegreya-sans-latin-400-normal.woff2", "alegreya-sans/files/alegreya-sans-latin-ext-400-normal.woff2"],
    "medium": ["alegreya-sans/files/alegreya-sans-latin-500-normal.woff2", "alegreya-sans/files/alegreya-sans-latin-ext-500-normal.woff2"],
}
ASCII = "".join(map(chr, range(32, 127)))
EXTRA = "’‘“”–—…éèêëàâçîïôûüöäßÜÖÄÀÉąćęłńóśźżĄĆĘŁŃÓŚŹŻ"
LIGATURES = ["ffi", "ffl", "fi", "fl", "ff"]


class Outline(BasePen):
    """Writes a glyph as a compact SVG path: relative coordinates on a 1000-unit em, y down."""

    def __init__(self, glyphs, scale):
        super().__init__(glyphs)
        self.k, self.d, self.at = scale, [], (0, 0)

    def _put(self, cmd, *pts):
        pts = [(round(x * self.k), round(-y * self.k)) for x, y in pts]
        nums = [v for x, y in pts for v in (x - self.at[0], y - self.at[1])]
        if cmd == "l" and nums == [0, 0]:
            return
        self.d.append(cmd + "".join(str(n) if i == 0 or n < 0 else f" {n}" for i, n in enumerate(nums)))
        self.at = pts[-1]

    def _moveTo(self, p):
        self.at = (0, 0) if not self.d else self.at
        self.start = (round(p[0] * self.k), round(-p[1] * self.k))
        self._put("m", p)

    def _lineTo(self, p): self._put("l", p)
    def _curveToOne(self, a, b, c): self._put("c", a, b, c)
    def _qCurveToOne(self, a, b): self._put("q", a, b)

    def _closePath(self):
        self.d.append("z")
        self.at = self.start


out = {}
for face, files in FACES.items():
    glyphs, kern, digits = {}, {}, {}
    for file in files:
        tt = TTFont(FONTS / file)
        tt.flavor = None
        buf = io.BytesIO(); tt.save(buf)
        font = hb.Font(hb.Face(buf.getvalue()))
        upm, cmap, gs, order = tt["head"].unitsPerEm, tt.getBestCmap(), tt.getGlyphSet(), tt.getGlyphOrder()
        k = 1000 / upm

        def shape(text, features=None):
            b = hb.Buffer(); b.add_str(text); b.guess_segment_properties()
            hb.shape(font, b, features or {})
            return [(i.codepoint, p.x_advance) for i, p in zip(b.glyph_infos, b.glyph_positions)]

        def outline(gid):
            pen = Outline(gs, k)
            gs[order[gid]].draw(pen)
            return "".join(pen.d)

        have = [c for c in ASCII + EXTRA if ord(c) in cmap and c not in glyphs]
        for c in have:
            # Lining figures: they sit better in short facts such as "28 apps".
            gid, adv = shape(c, {"lnum": True} if c.isdigit() else {"liga": False})[0]
            glyphs[c] = [round(adv * k), outline(gid)]
        for lig in LIGATURES:
            if lig not in glyphs and all(ord(c) in cmap for c in lig):
                s = shape(lig)
                if len(s) == 1:
                    glyphs[lig] = [round(s[0][1] * k), outline(s[0][0])]
        pairs = [c for c in have if c in ASCII and c != " "] + [c for c in have if c in "’“”é"]
        for a in pairs:
            for b in pairs:
                if a.isdigit() or b.isdigit():
                    continue
                s = shape(a + b, {"liga": False, "dlig": False, "clig": False})
                if len(s) == 2:
                    d = round(s[0][1] * k) - glyphs[a][0]
                    if abs(d) >= 8:
                        kern[a + b] = d
    out[face] = {"glyphs": glyphs, "kern": kern}
    print(face, len(glyphs), "glyphs", len(kern), "kerning pairs", [g for g in glyphs if len(g) > 1])
(ROOT / "data/type.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print((ROOT / "data/type.json").stat().st_size // 1024, "KB")
