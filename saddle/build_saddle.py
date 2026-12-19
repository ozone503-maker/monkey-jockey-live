import sys, json, re, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
REPO, OUTJ, OUTP = sys.argv[1], sys.argv[2], sys.argv[3]
DOGS = ['meatball','beaux','kira','penny','mike','diva','noodle','ghostbuster']
NAMES = dict(meatball='Meatball',beaux='Beaux',kira='Kira',penny='Penny',mike='Mike',diva='Diva',noodle='Noodle',ghostbuster='Ghostbuster')
FR = ['h','e','f','g']                      # live play order (DOG_CYCLE src order)
gait = open(f'{REPO}/js/gait.js').read()
art = open(f'{REPO}/js/art.js').read()

# ---- live registration values (js/gait.js DOG_CYCLE) and dog scale (js/art.js DOG_SCALE)
cyc = {}
for d in DOGS:
    b = gait[gait.index(f'  {d}: {{ src:'):]; b = b[:b.index('at: [0.00')]
    g = lambda k: re.search(r'\b' + k + r': \[?([-\d. ]+(?:, [-\d.]+)*)', b).group(1)
    cyc[d] = dict(ground=float(g('ground')), perDogH=float(g('perDogH')),
                  dy=[float(v) for v in g('dy').split(',')],
                  dx=[float(v) for v in g(r'dx').split(',')] if re.search(r'\bdx:', b) else [0,0,0,0])
sc = {d: float(re.search(rf'{d}:([\d.]+)', art[art.index('const DOG_SCALE'):]).group(1)) for d in DOGS}
# Oct 16 anchor table: neck base per frame (used as the withers / hand target)
blk = gait[gait.index('const DOG_ANCHORS'):gait.index('/* map frame anchors')]
neck = {}; cur = None
for line in blk.splitlines():
    m = re.match(r'\s+(\w+): \{$', line)
    if m: cur = m.group(1); neck[cur] = {}; continue
    m = re.match(r'\s+(\w): \{seat: \[\d+, \d+\], neck: \[(\d+), (\d+)\]', line)
    if m: neck[cur][m.group(1)] = (int(m.group(2)), int(m.group(3)))

def contour(m):
    H, W = m.shape; top = np.full(W, np.nan)
    for x in np.where(m.any(0))[0]: top[x] = np.argmax(m[:, x])
    return top
def topat(top, x, r=6):
    v = [top[i] for i in range(int(x) - r, int(x) + r + 1) if 0 <= i < len(top) and not np.isnan(top[i])]
    return float(np.median(v))

SEAT_BACK = 0.25        # seat sits this many dog-units behind the withers, on the back contour
dogs_out = {}; imgs = {}
for d in DOGS:
    C = cyc[d]; U = C['perDogH']; s = sc[d]
    frames = {}
    for i, k in enumerate(FR):
        im = Image.open(f'{REPO}/assets/dogs/{d}/gallop-{k}.webp').convert('RGBA'); imgs[(d, k)] = im
        m = np.array(im)[:, :, 3] >= 128; top = contour(m)
        wx = neck[d][k][0]; wy = topat(top, wx, 4)
        sx = wx - SEAT_BACK * U; sy = topat(top, sx)
        ground = C['ground'] - C['dy'][i]
        frames[k] = dict(seat=[round(sx, 1), round(sy, 1)], withers=[wx, round(wy, 1)],
                         ground=round(ground, 1), seatLift=round((ground - sy) / U, 4))
    lifts = [frames[k]['seatLift'] for k in FR]; mean = sum(lifts) / 4
    for k in FR: frames[k]['bob'] = round(frames[k]['seatLift'] - mean, 4)
    W = imgs[(d, 'e')].width
    dogs_out[d] = dict(name=NAMES[d], scale=s, spritePxPerUnit=round(U / s, 3), frameSize=[W, 380],
                       playOrder=FR, frames=frames, seatLiftMean=round(mean, 4),
                       riderScaleMul=round(1 / s, 4))

# ---- riders (js/gait.js RIDER_SIDE hip/hands + RIDER_SIDE_SCALE tiers, SIDE_UNIT 485)
tiers = dict((k.strip("'"), float(v)) for k, v in re.findall(r"'?([\w-]+)'?: ([\d.]+)", gait[gait.index('const RIDER_SIDE_SCALE'):gait.index('const SIDE_UNIT')].split('=',1)[1]))
RIDERS = ['shockbot','nonna','ipo','erv','mystery-drone-pilot','monkey-jockey','dinny','fonk']
RN = {'shockbot':'ShockBot','nonna':'Nonna','ipo':'Ipo','erv':'Erv','mystery-drone-pilot':'Mystery Drone Pilot','monkey-jockey':'Monkey Jockey','dinny':'Dinny','fonk':'Fonk'}
# live side size: rider image height on screen = dogH * 485 * tier / 555 * 0.667 * 1.2824  (dogH = Penny unit at scale 1)
K = 485 / 555 * 0.667 * (555 * 1.55 / 671)
riders_out = {}
for r in RIDERS:
    mm = re.search(rf"'?{r}'?: \{{src: '[^']+', w: (\d+), h: (\d+), hip: \[(\d+), (\d+)\], hands: \[(\d+), (\d+)\]", gait)
    w, h, hx, hy, ax, ay = map(int, mm.groups())
    hU = K * tiers[r]                      # rider image height in world units
    ppu = h / hU
    reach = (ax - hx) / ppu
    off = {}
    for d in DOGS:
        sw = SEAT_BACK * sc[d]                         # seat -> withers distance, world units
        off[d] = round(max(0.0, min(0.20 * sc[d], reach - sw)), 4)
    riders_out[r] = dict(name=RN[r], sprite=f'assets/riders/{r}-side.webp', size=[w, h], sizeTier=tiers[r],
                         spritePxPerUnit=round(ppu, 3), heightUnits=round(hU, 4),
                         hip=[hx, hy], hands=[ax, ay], hipBackOnDog=off)

cfg = dict(
    version='2026-12-18 fri night',
    source='ozone503-maker/monkey-jockey-live main b5326e9, assets/dogs/<id>/gallop-<frame>.webp and assets/riders/<id>-side.webp',
    units=dict(world='1 unit = Penny height unit (her gallop sprite at perDogH 394.57 px). Dog world size = sprite px / spritePxPerUnit. Rider world size = sprite px / spritePxPerUnit.',
               pixels='seat, withers, ground, hip, hands are in that sprite image own pixels, origin top-left, y down',
               seatLift='seat height above that frame ground line, in world units / dog scale (dog-relative)',
               bob='seatLift minus the dog average, per frame (dog-relative)'),
    howToMount=['Pin each dog frame by its pivot = (seat.x, ground) at the dog world position on the track, so the seat never slides between frames.',
                'Put the rider hip pixel on the seat, moved back along the dog by hipBackOnDog[dog] world units and down by sinkUnits.',
                'Draw the rider at its own spritePxPerUnit; never scale riders by the dog. riderScaleMul is the same fix for code that scales riders off the dog (1 / dog scale).',
                'Hands land at or just past the withers point.'],
    seatBackUnits=SEAT_BACK, sinkUnits=0.02,
    dogs=dogs_out, riders=riders_out)
json.dump(cfg, open(OUTJ, 'w'), indent=1)

# ======================= SHEET =======================
SW = 1600
try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 20)
except Exception:
    F = f = ImageFont.load_default()
BG = (226, 232, 238)
def dot(g, p, col, r=8, sq=False):
    x, y = p; box = [x - r, y - r, x + r, y + r]
    (g.rectangle if sq else g.ellipse)(box, fill=col, outline=(0, 0, 0), width=2)

rows = []
# A) every dog, every frame, pinned on its pivot, seat (red) + withers (yellow)
cellW, cellH, Z = SW // 4, 190, 0.40
for d in DOGS:
    row = Image.new('RGBA', (SW, cellH), BG); g = ImageDraw.Draw(row)
    for c, k in enumerate(FR):
        fr = dogs_out[d]['frames'][k]; im = imgs[(d, k)]
        z = Z * 380 / cyc[d]['perDogH'] * sc[d] * 0.95      # world-scaled
        px, py = c * cellW + cellW * 0.55, cellH - 12        # pivot (seat x, ground)
        ox, oy = px - fr['seat'][0] * z, py - fr['ground'] * z
        sm = im.resize((max(1, int(im.width * z)), max(1, int(im.height * z))))
        row.alpha_composite(sm, (int(ox), int(oy)))
        g.line([c * cellW + 8, py, (c + 1) * cellW - 8, py], fill=(120, 130, 140), width=2)
        dot(g, (ox + fr['withers'][0] * z, oy + fr['withers'][1] * z), (255, 214, 0), 6)
        dot(g, (ox + fr['seat'][0] * z, oy + fr['seat'][1] * z), (230, 30, 30), 8)
        g.text((c * cellW + 10, 6), f'{k}  lift {fr["seatLift"]:.2f}', font=f, fill=(60, 60, 60))
    g.text((10, cellH - 40), NAMES[d], font=F, fill=(20, 20, 20))
    rows.append(row)

def mount(canvas, d, k, r, px, py, z, marks=False):
    """draw dog frame k pinned at (px,py)=pivot, rider r mounted from the config; z = screen px per world unit"""
    fr = dogs_out[d]['frames'][k]; im = imgs[(d, k)]; Dz = z / dogs_out[d]['spritePxPerUnit']
    ox, oy = px - fr['seat'][0] * Dz, py - fr['ground'] * Dz
    R = riders_out[r]; rim = Image.open(f'{REPO}/{R["sprite"]}').convert('RGBA'); Rz = z / R['spritePxPerUnit']
    sx, sy = ox + fr['seat'][0] * Dz, oy + fr['seat'][1] * Dz
    hx = sx - R['hipBackOnDog'][d] * z
    # stay on the back contour after sliding back
    m = np.array(im)[:, :, 3] >= 128; top = contour(m)
    hy = oy + topat(top, (hx - ox) / Dz) * Dz + cfg['sinkUnits'] * z
    rsm = rim.resize((int(rim.width * Rz), int(rim.height * Rz)))
    canvas.alpha_composite(rsm, (int(hx - R['hip'][0] * Rz), int(hy - R['hip'][1] * Rz)))
    dsm = im.resize((int(im.width * Dz), int(im.height * Dz)))
    # dog drawn over the rider's lower legs only (near-side legs hang behind the body)
    canvas.alpha_composite(dsm, (int(ox), int(oy)))
    # redraw rider top half over the dog so the body sits on the back
    cut = int(R['hip'][1] * Rz) + 2
    canvas.alpha_composite(rsm.crop((0, 0, rsm.width, cut)), (int(hx - R['hip'][0] * Rz), int(hy - R['hip'][1] * Rz)))
    if marks:
        g = ImageDraw.Draw(canvas); dot(g, (sx, sy), (230, 30, 30), 6); dot(g, (hx, hy), (255, 0, 255), 6, True)
    return canvas

# B) Monkey Jockey on Penny, all four frames, from the config numbers
bh = 300; B = Image.new('RGBA', (SW, bh), (250, 246, 236)); g = ImageDraw.Draw(B)
g.text((10, 8), 'Test: Monkey Jockey on Penny, all 4 frames, mounted only from the anchor file', font=F, fill=(20, 20, 20))
for c, k in enumerate(FR):
    mount(B, 'penny', k, 'monkey-jockey', c * cellW + cellW * 0.52, bh - 16, 150, marks=True)
    g.line([c * cellW + 8, bh - 16, (c + 1) * cellW - 8, bh - 16], fill=(150, 140, 120), width=2)
rows.append(B)

# C) size lineup: every dog with Monkey Jockey at true world scale (rider stays one size)
ch = 520; Cc = Image.new('RGBA', (SW, ch), (236, 244, 236)); g = ImageDraw.Draw(Cc)
g.text((10, 8), 'Same Monkey Jockey on every dog, true scale (frame e)', font=F, fill=(20, 20, 20))
for i, d in enumerate(DOGS):
    c, rr = i % 4, i // 4
    gy = 250 + rr * 240
    mount(Cc, d, 'e', 'monkey-jockey', c * 400 + 225, gy, 150)
    g.line([c * 400 + 8, gy, (c + 1) * 400 - 8, gy], fill=(140, 150, 140), width=2)
    g.text((c * 400 + 12, gy - 28), NAMES[d], font=f, fill=(20, 20, 20))
rows.append(Cc)

head = Image.new('RGBA', (SW, 92), (30, 36, 44)); g = ImageDraw.Draw(head)
g.text((14, 10), 'Monkey Jockey saddle sheet  (fri night Dec 18)', font=F, fill=(255, 255, 255))
g.text((14, 50), 'red = seat (rider hip goes here)   yellow = withers (hands land here)   grey line = ground, frames pinned at the seat', font=f, fill=(220, 220, 220))
rows.insert(0, head)
H = sum(r.height for r in rows); sheet = Image.new('RGB', (SW, H), BG); y = 0
for r in rows: sheet.paste(r, (0, y), r); y += r.height
sheet.save(OUTP)
print('ok', sheet.size)
