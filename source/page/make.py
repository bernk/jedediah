# Builds ../../game/index.html: puts the contour lines of the title screen into index.src.html
import json, pathlib
here = pathlib.Path(__file__).resolve().parent
c = json.loads((here / 'contours.json').read_text())
def keep(p):
    x, y = p[1:].split('l')[0].split(' ')
    return not (int(y) > 1250 and int(x) < 760)
P = ''.join(f'<path pathLength="1" class="{"shore" if l == 1 else "line"}" style="--d:{i/len(c):.2f}" d="{p}"/>' for i, (l, ps) in enumerate(c) for p in ps if keep(p))
s = (here / 'index.src.html').read_text().replace('@W@', '1200').replace('@H@', '1380').replace('@CONTOURS@', P)
(here.parent.parent / 'game' / 'index.html').write_text(s)
print(len(s), 'characters written')
