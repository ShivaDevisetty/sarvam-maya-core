# python scripts/make-goal-lottie.py public/lottie/goal-reached.json ../mobile/assets/lottie/goal-reached.json
# Writes the original "goal reached" Lottie animation (ADR 0029, M19, O19) for web and Flutter. Drawn here in code:
# a disc and a ring pop in with a light overshoot, a check draws itself just after (follow-through), and eight dots
# fly out on curved paths and fade. 200 x 200, 60 fps, 1.2 s. Colours are teal and are recoloured to the account's
# accent at run time (layer classes on the web, value delegates in Flutter).
import json, math, sys

ACC = [0.024, 0.498, 0.482, 1]
ACC2 = [0.412, 0.847, 0.784, 1]
EASE_O = {"x": [0.3, 0.3, 0.3], "y": [0, 0, 0]}
EASE_I = {"x": [0.2, 0.2, 0.2], "y": [1, 1, 1]}
E1_O = {"x": [0.3], "y": [0]}
E1_I = {"x": [0.2], "y": [1]}
OP = 72


def static(v):
    return {"a": 0, "k": v}


def anim1(frames):  # [(t, value)] for one-dimensional values
    k = []
    for i, (t, v) in enumerate(frames):
        f = {"t": t, "s": [v]}
        if i < len(frames) - 1:
            f["o"], f["i"] = E1_O, E1_I
        k.append(f)
    return {"a": 1, "k": k}


def anim3(frames):
    k = []
    for i, (t, v) in enumerate(frames):
        f = {"t": t, "s": v}
        if i < len(frames) - 1:
            f["o"], f["i"] = EASE_O, EASE_I
        k.append(f)
    return {"a": 1, "k": k}


def transform(p=None, s=None, o=None):
    return {"o": o or static(100), "r": static(0), "p": p or static([100, 100, 0]), "a": static([0, 0, 0]), "s": s or static([100, 100, 100])}


def group(items):
    return [{"ty": "gr", "nm": "g", "it": items + [{"ty": "tr", "p": static([0, 0]), "a": static([0, 0]), "s": static([100, 100]), "r": static(0), "o": static(100)}]}]


def layer(ind, name, cls, ks, shapes):
    return {"ddd": 0, "ind": ind, "ty": 4, "nm": name, "cl": cls, "sr": 1, "ks": ks, "ao": 0, "shapes": shapes, "ip": 0, "op": OP, "st": 0, "bm": 0}


layers = []
pop = anim3([(0, [60, 60, 100]), (10, [106, 106, 100]), (18, [100, 100, 100])])
fade_in = anim1([(0, 0), (6, 100)])
check = group([
    {"ty": "sh", "nm": "p", "ks": static({"i": [[0, 0], [0, 0], [0, 0]], "o": [[0, 0], [0, 0], [0, 0]], "v": [[-26, 2], [-8, 20], [28, -18]], "c": False})},
    {"ty": "tm", "nm": "t", "s": static(0), "e": anim1([(12, 0), (30, 100)]), "o": static(0), "m": 1},
    {"ty": "st", "nm": "s", "c": static(ACC), "o": static(100), "w": static(11), "lc": 2, "lj": 2},
])
layers.append(layer(1, "check", "lt-accent", transform(s=pop), check))
ring = group([
    {"ty": "el", "nm": "e", "d": 1, "p": static([0, 0]), "s": static([120, 120])},
    {"ty": "st", "nm": "s", "c": static(ACC), "o": static(100), "w": static(8), "lc": 2, "lj": 2},
])
layers.append(layer(2, "ring", "lt-accent", transform(s=pop, o=fade_in), ring))
for i in range(8):
    a = math.pi * 2 * i / 8 - math.pi / 2
    d = (math.cos(a), math.sin(a))
    perp = (-d[1], d[0])
    end = [round(100 + 84 * d[0], 2), round(100 + 84 * d[1], 2), 0]
    p = {"a": 1, "k": [
        {"t": 14, "s": [100, 100, 0], "o": {"x": 0.2, "y": 0.6}, "i": {"x": 0.2, "y": 1},
         "to": [round(perp[0] * 18 + d[0] * 20, 2), round(perp[1] * 18 + d[1] * 20, 2), 0],
         "ti": [round(perp[0] * 12, 2), round(perp[1] * 12, 2), 0]},
        {"t": 46, "s": end},
    ]}
    o = anim1([(13, 0), (15, 100), (38, 100), (56, 0)])
    s = anim3([(14, [100, 100, 100]), (56, [55, 55, 100])])
    dot = group([
        {"ty": "el", "nm": "e", "d": 1, "p": static([0, 0]), "s": static([12 if i % 2 else 10, 12 if i % 2 else 10])},
        {"ty": "fl", "nm": "f", "c": static(ACC2 if i % 2 else ACC), "o": static(100), "r": 1},
    ])
    layers.append(layer(3 + i, f"dot{i}", "lt-accent2" if i % 2 else "lt-accent", transform(p=p, s=s, o=o), dot))
disc = group([
    {"ty": "el", "nm": "e", "d": 1, "p": static([0, 0]), "s": static([150, 150])},
    {"ty": "fl", "nm": "f", "c": static(ACC2), "o": static(22), "r": 1},
])
layers.append(layer(11, "disc", "lt-accent2", transform(s=pop, o=fade_in), disc))

doc = {"v": "5.7.4", "fr": 60, "ip": 0, "op": OP, "w": 200, "h": 200, "nm": "goal-reached", "ddd": 0, "assets": [], "layers": layers}
text = json.dumps(doc, separators=(",", ":"))
for out in sys.argv[1:]:
    with open(out, "w", encoding="utf8", newline="\n") as f:
        f.write(text)
print(len(text), "bytes")
