#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""按实际用字生成 woff2 子集并输出 @font-face CSS（供 build-page 调用）。
用法：python font-subset.py --theme material --chars-file /tmp/chars.txt --out /tmp/fonts.css
依赖：fontTools（Python 3，可用 QBANK_PYTHON 指定解释器）。字体源在 assets/fonts-src，缓存写 assets/fonts-cache。
"""
import argparse, base64
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = ROOT / "assets" / "fonts-src"
CACHE = ROOT / "assets" / "fonts-cache"
CACHE.mkdir(parents=True, exist_ok=True)

THEMES = {
    "material": [("Roboto", 400, "ProtoRoboto"), ("Roboto", 600, "ProtoRoboto"),
                 ("Noto", 400, "ProtoNoto"), ("Noto", 600, "ProtoNoto"), ("Noto", 700, "ProtoNoto")],
    "ios-frosted": [("Inter", 400, "ProtoInter"), ("Inter", 600, "ProtoInter"), ("Inter", 700, "ProtoInter"),
                    ("Noto", 400, "ProtoNoto"), ("Noto", 600, "ProtoNoto"), ("Noto", 700, "ProtoNoto")],
    "win10-tiles": [("Selawik", 400, "ProtoSelawik"), ("Selawik", 700, "ProtoSelawik"),
                    ("Noto", 400, "ProtoNoto"), ("Noto", 600, "ProtoNoto"), ("Noto", 700, "ProtoNoto")],
}


def instance_font(source, weight, target):
    if target.exists():
        return
    f = TTFont(str(source))
    axes = {"wght": weight}
    if "fvar" in f:
        tags = [a.axisTag for a in f["fvar"].axes]
        if "wdth" in tags:
            axes["wdth"] = 100
        if "opsz" in tags:
            axes["opsz"] = 14
        f = instantiateVariableFont(f, axes, inplace=False)
    f.save(str(target))


def make_subset(source, text, target):
    if target.exists() and target.stat().st_size > 500:
        return
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.hinting = False
    font = subset.load_font(str(source), opts)
    ss = subset.Subsetter(options=opts)
    ss.populate(text=text)
    ss.subset(font)
    subset.save_font(font, str(target), opts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--theme", required=True, choices=list(THEMES))
    ap.add_argument("--chars-file", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    chars = Path(a.chars_file).read_text(encoding="utf-8")
    css = []
    srcs = {"Roboto": SRC / "Roboto.ttf", "Inter": SRC / "Inter.ttf", "Noto": SRC / "NotoSansSC.ttf"}
    for fam, w, cssfam in THEMES[a.theme]:
        if fam == "Selawik":
            inst = SRC / "selawik" / ("selawk.ttf" if w == 400 else "selawkb.ttf")
        else:
            inst = CACHE / f"{fam}-{w}.ttf"
            instance_font(srcs[fam], w, inst)
        out = CACHE / f"{cssfam}-{w}.woff2"
        make_subset(inst, chars, out)
        b64 = base64.b64encode(out.read_bytes()).decode("ascii")
        css.append("@font-face{font-family:'%s';src:url(data:font/woff2;base64,%s) format('woff2');font-weight:%d;font-style:normal;font-display:swap}" % (cssfam, b64, w))
    Path(a.out).write_text("\n".join(css), encoding="utf-8")

if __name__ == "__main__":
    main()
