"""Builds js/icons.js from the Lucide icon set (npm: lucide-static).
   python make_icons.py <lucide-static folder> <www folder>"""
import re, sys, json, shutil
SRC, WWW = sys.argv[1:3]
MAP = dict(
 close='x', undo='undo-2', redo='redo-2', cmp='square-split-horizontal', save='download', share='share-2', photo='image-plus', info='info', done='check', back='chevron-left', plus='plus', minus='minus', pick='pipette', down='chevron-down', shuffle='shuffle', dots='ellipsis-vertical', mark='bookmark-plus', cube='file-box', bin='trash-2', eye='eye', hid='eye-off', up='arrow-up', edit='sliders-horizontal', reset='rotate-ccw', keep='pencil',
 angle='rotate-cw', left='arrow-left', right='chevron-right', crop='crop', flip='flip-vertical-2', flipv='flip-horizontal-2', copy='copy', grip='grip-vertical', heart='heart')
out = {}
for k, n in MAP.items():
    s = open(f'{SRC}/icons/{n}.svg').read()
    out[k] = re.sub(r'\s+', ' ', re.search(r'<svg[^>]*>(.*)</svg>', s, re.S).group(1)).strip()
open(f'{WWW}/js/icons.js', 'w').write('// Lucide icons (ISC licence, see fonts/Lucide-ISC.txt). Made by tools/make_icons.py\nexport const ICONS = ' + json.dumps(out, indent=0) + ';\n')
shutil.copy(f'{SRC}/LICENSE', f'{WWW}/fonts/Lucide-ISC.txt')
print(len(out))
