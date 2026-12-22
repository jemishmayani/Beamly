"""Builds js/icons.js from the Lucide icon set (npm: lucide-static).
   python make_icons.py <lucide-static folder> <www folder>"""
import re, sys, json, shutil
SRC, WWW = sys.argv[1:3]
MAP = dict(
 close='x', undo='undo-2', redo='redo-2', cmp='square-split-horizontal', save='download', share='share-2', photo='image-plus', sample='trees', info='info', done='check', back='chevron-left', plus='plus', bin='trash-2', eye='eye', hid='eye-off', up='arrow-up', edit='sliders-horizontal', reset='rotate-ccw', keep='pencil',
 effects='sparkles', light='flashlight', looks='swatch-book', adjust='sliders-horizontal', crop='crop', layers='layers',
 light_volume='lamp-ceiling', light_leaks='sunset', sun_rays='sun', lens_flares='sparkle', bokeh='circle-dot', glass_prism='pyramid', rain='cloud-rain', snow='snowflake', fog='cloud-fog', lightning='zap', water_drops='droplets', stars='star', aurora='moon-star', underwater='waves', falling='leaf', smoke='wind', embers='flame', shadows='blinds', film_dust='film',
 opacity='eclipse', scale='scaling', angle='rotate-cw', bright='sun-medium', hue='rainbow', sat='droplet', blur='circle-dashed', blend='blend', fh='flip-vertical-2', fv='flip-horizontal-2', erase='eraser', restore='brush', brush='circle',
 presets='wand-sparkles', mode='lightbulb', col='palette', volume='sun-medium', reach='move-diagonal', spread='unfold-horizontal', soft='feather', haze='cloud-fog', dust='sparkles', behind='user-round', dim='moon', rays='sun', beam='flashlight', glow='lightbulb', window='blinds', moon='moon', neon='disc-3',
 exposure='aperture', contrast='contrast', highlights='sun', shadow='moon', warmth='thermometer', tint='pipette', saturation='droplet', sharpen='triangle', fade='cloud', vignette='focus', grain='grip',
 screen='sun', add='circle-plus', softlight='feather', overlay='layers-2', multiply='moon', normal='square', turn='rotate-cw-square', free='scan')
out = {}
for k, n in MAP.items():
    s = open(f'{SRC}/icons/{n}.svg').read()
    out[k] = re.sub(r'\s+', ' ', re.search(r'<svg[^>]*>(.*)</svg>', s, re.S).group(1)).strip()
open(f'{WWW}/js/icons.js', 'w').write('// Lucide icons (ISC licence, see fonts/Lucide-ISC.txt). Made by tools/make_icons.py\nexport const ICONS = ' + json.dumps(out, indent=0) + ';\n')
shutil.copy(f'{SRC}/LICENSE', f'{WWW}/fonts/Lucide-ISC.txt')
print(len(out))
