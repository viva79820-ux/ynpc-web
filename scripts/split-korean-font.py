"""Keep the common UI glyphs together, with separate chunks for the remaining Korean text.

Requires fonttools with Brotli support. Pass the full Noto Sans KR variable font
and the corresponding OFL text as arguments.
"""
from pathlib import Path
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets" / "fonts"


def ranges(points):
    start = end = None
    groups = []
    for number in sorted(points):
        if start is None:
            start = end = number
        elif number == end + 1:
            end = number
        else:
            groups.append((start, end))
            start = end = number
    if start is not None:
        groups.append((start, end))
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in groups)


def make_font(source, name, points):
    with TTFont(source) as font:
        options = subset.Options()
        options.flavor = "woff2"
        builder = subset.Subsetter(options=options)
        builder.populate(unicodes=points)
        builder.subset(font)
        font.flavor = "woff2"
        font.save(OUTPUT / name)
    return (
        "@font-face {\n"
        "  font-family: YN;\n"
        f"  src: url('{name}') format('woff2');\n"
        "  font-style: normal;\n"
        "  font-weight: 100 900;\n"
        "  font-display: swap;\n"
        f"  unicode-range: {ranges(points)};\n"
        "}\n"
    )


source, license_file = map(Path, sys.argv[1:])
with TTFont(source) as original:
    cmap = set(original.getBestCmap())
    weights = [(axis.minValue, axis.maxValue) for axis in original["fvar"].axes if axis.axisTag == "wght"]
assert weights == [(100, 900)]
hangul = set(range(0xAC00, 0xD7A4))
jamo = set().union(range(0x1100, 0x1200), range(0x3130, 0x3190), range(0xA960, 0xA980), range(0xD7B0, 0xD800)) & cmap
assert hangul <= cmap
text = "".join(path.read_text(encoding="utf-8-sig") for path in [
    ROOT / "index.html", ROOT / "app.js",
    *sorted((ROOT / "case-pages").glob("*.html")),
    *sorted((ROOT / "case-src").glob("*.js")),
])
common = ({ord(ch) for ch in text if ch.isprintable()} | set(range(0x20, 0x7F))) & cmap
remaining = sorted((hangul | jamo) - common)
OUTPUT.mkdir(parents=True, exist_ok=True)
styles = [make_font(source, "noto-sans-kr-ui.woff2", common)]
for index in range(0, len(remaining), 600):
    chunk = set(remaining[index:index + 600])
    styles.append(make_font(source, f"noto-sans-kr-ko-{index // 600 + 1:02}.woff2", chunk))
(OUTPUT / "noto-sans-kr.css").write_text("\n".join(styles), encoding="utf-8")
(OUTPUT / "OFL.txt").write_bytes(license_file.read_bytes())
print(f"UI font: {(OUTPUT / 'noto-sans-kr-ui.woff2').stat().st_size:,} bytes. Korean syllables: {len(hangul):,}.")
