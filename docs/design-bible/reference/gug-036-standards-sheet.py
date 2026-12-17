"""Generates gug-036-standards-sheet.svg. Run: python3 docs/design-bible/reference/gug-036-standards-sheet.py docs/design-bible/reference/gug-036-standards-sheet.svg"""
import sys
S = 2.5  # drawing scale: 2.5 screen px per world unit
MID, RUST, GOLD, SAGE, CREAM, ORBIT = '#192A32', '#AD5035', '#D6A050', '#929F87', '#EADCC3', '#56777E'
PARCH, SAND, TIMBER, SOFT = '#F6EEDF', '#B89770', '#51483D', '#243B45'
W, H = 1440, 1060
o = []
def a(s): o.append(s)
def t(x, y, s, size=15, anchor='start', weight='normal', fill=MID, family='IBM Plex Sans, Helvetica, Arial, sans-serif'):
    s = s.replace('&', '&amp;').replace('<', '&lt;')
    a(f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{s}</text>')
def rect(x, y, w, h, fill='none', stroke=MID, sw=2, dash=None, rx=0, op=1):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    a(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d} opacity="{op}"/>')
def line(x1, y1, x2, y2, stroke=MID, sw=2, dash=None, marker=False):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    m = ' marker-end="url(#arrow)"' if marker else ''
    a(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}"{d}{m}/>')
def cross(x, y, c=RUST, r=9):
    line(x - r, y, x + r, y, c, 2.5); line(x, y - r, x, y + r, c, 2.5)
    a(f'<circle cx="{x}" cy="{y}" r="4" fill="{c}"/>')

a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
a(f'<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="{MID}"/></marker>'
  f'<pattern id="grid" width="{32*S}" height="{32*S}" patternUnits="userSpaceOnUse"><path d="M {32*S} 0 L 0 0 0 {32*S}" fill="none" stroke="{SAND}" stroke-width="1" opacity="0.6"/></pattern></defs>')
rect(0, 0, W, H, PARCH, 'none', 0)
t(40, 52, 'GUG-036 Perspective & Sprite Standards: reference sheet', 30, weight='bold', family='Arvo, Georgia, serif')
t(40, 80, 'Proposed for approval. Drawn at 2.5 screen px per world unit. 1 world unit = 1 CSS px at gameplay zoom 1. Tile = 32 units.', 15, fill=SOFT)

def panel(x, y, w, h, title):
    rect(x, y, w, h, CREAM, MID, 2, rx=10)
    t(x + 18, y + 32, title, 19, weight='bold', family='Arvo, Georgia, serif')

# --- Panel A: scale lineup ---
ax, ay, aw, ah = 40, 104, 820, 500
panel(ax, ay, aw, ah, 'A. Scale: characters, door and storey on the 32-unit tile grid')
gx, gy = ax + 30, ay + 60
gw = 24 * 32  # grid area width in screen px
ROWS = 4
a(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{ROWS*32*S}" fill="url(#grid)" stroke="{SAND}"/>')
ground = gy + ROWS * 32 * S  # ground line y (screen)
line(gx, ground, gx + gw, ground, MID, 2.5)
# cowgirl 40x48 box, feet at ground
cx = gx + 70
rect(cx - 20 * S, ground - 48 * S, 40 * S, 48 * S, 'none', ORBIT, 1.5, '6 4')
# silhouette: hat, head, body, legs
a(f'<ellipse cx="{cx}" cy="{ground - 42*S}" rx="{17*S}" ry="{3.2*S}" fill="{TIMBER}"/>')
rect(cx - 7 * S, ground - 48 * S, 14 * S, 7 * S, TIMBER, 'none', 0, rx=6)
a(f'<circle cx="{cx}" cy="{ground - 35*S}" r="{6*S}" fill="#E9C9A6" stroke="{MID}" stroke-width="2"/>')
rect(cx - 6 * S, ground - 30 * S, 12 * S, 3 * S, RUST, 'none', 0)  # bandana
rect(cx - 9 * S, ground - 27 * S, 18 * S, 15 * S, RUST, MID, 2, rx=8)
rect(cx - 7 * S, ground - 12 * S, 5 * S, 12 * S, SOFT, 'none', 0)
rect(cx + 2 * S, ground - 12 * S, 5 * S, 12 * S, SOFT, 'none', 0)
rect(cx - 11 * S, ground - 10 * S, 22 * S, 20 * S, 'none', RUST, 2, '3 3')  # footprint 22x20 centred on feet
cross(cx, ground)
t(cx, ground + 52, 'Cowgirl: 40×48 canvas', 14, 'middle', 'bold')
t(cx, ground + 70, 'silhouette 44–48 tall', 13, 'middle')
t(cx, ground + 86, 'footprint 22×20 (dashed)', 13, 'middle')
# scout 34x28
sx = gx + 240
rect(sx - 17 * S, ground - 28 * S, 34 * S, 28 * S, 'none', ORBIT, 1.5, '6 4')
a(f'<ellipse cx="{sx}" cy="{ground - 12*S}" rx="{13*S}" ry="{7*S}" fill="#F3EBDD" stroke="{MID}" stroke-width="2"/>')
a(f'<ellipse cx="{sx - 4*S}" cy="{ground - 13*S}" rx="{5*S}" ry="{4*S}" fill="#8A5A3B"/>')
a(f'<circle cx="{sx + 11*S}" cy="{ground - 21*S}" r="{5*S}" fill="#F3EBDD" stroke="{MID}" stroke-width="2"/>')
a(f'<ellipse cx="{sx + 8*S}" cy="{ground - 20*S}" rx="{2*S}" ry="{4*S}" fill="#8A5A3B"/>')
rect(sx + 7 * S, ground - 17 * S, 7 * S, 2 * S, RUST, 'none', 0)
for dx in (-9, -4, 5, 10):
    rect(sx + dx * S, ground - 6 * S, 2.5 * S, 6 * S, '#F3EBDD', MID, 1.5)
cross(sx, ground)
t(sx, ground + 52, 'Scout: 34×28 canvas', 14, 'middle', 'bold')
t(sx, ground + 70, 'shoulder ≈ 14 (0.55 m)', 13, 'middle')
# door + wall
dx0 = gx + 400
rect(dx0, ground - 76 * S, 96 * S, 76 * S, '#C9A27A', MID, 2)  # wall front, 96 wide, eave 76
rect(dx0 + 30 * S, ground - 52 * S, 32 * S, 52 * S, TIMBER, MID, 2, rx=4)
line(dx0 - 14, ground - 76 * S, dx0 - 14, ground, MID, 1.5, marker=False)
t(dx0 - 20, ground - 38 * S, 'eave 76', 13, 'end')
t(dx0 + 46 * S, ground + 52, 'Door 32×52 (2.1 m)', 14, 'middle', 'bold')
t(dx0 + 46 * S, ground + 70, 'one storey: eave 72–80', 13, 'middle')
# metre ruler
mx = gx + gw - 30
for i in range(4):
    y1 = ground - (i + 1) * 24 * S
    rect(mx - 10, y1, 20, 24 * S, GOLD if i % 2 == 0 else CREAM, MID, 1.5)
t(mx, ground + 52, '1 m = 24 units', 14, 'middle', 'bold')
t(mx, ground + 70, '(4 m shown)', 13, 'middle')
t(gx + 4, gy - 8, '32-unit tiles', 12, fill=SOFT)

# --- Panel B: projection ---
bx, by, bw, bh = 880, 104, 520, 500
panel(bx, by, bw, bh, 'B. Projection: three-quarter, front + right side')
px, pgy = bx + 50, by + 420  # ground-contact line y
fw, fd, hh = 120, 60, 56  # footprint width/depth, wall height (world units) at scale 1.9
k = 1.6
# footprint (collider) dashed, extends up-screen from contact line
# receding right side face (parallel oblique: up and to the right)
sdx, sdy = 34 * k, -20 * k
x1 = px + fw * k
a(f'<polygon points="{x1},{pgy} {x1 + sdx},{pgy + sdy} {x1 + sdx},{pgy + sdy - hh*k} {x1},{pgy - hh*k}" fill="#A9845F" stroke="{MID}" stroke-width="2"/>')
# roof top plane over front + side
a(f'<polygon points="{px},{pgy - hh*k} {x1},{pgy - hh*k} {x1 + sdx},{pgy + sdy - hh*k} {px + sdx},{pgy + sdy - hh*k}" fill="#933E26" stroke="{MID}" stroke-width="2"/>')
# front wall from contact line up by height
rect(px, pgy - hh * k, fw * k, hh * k, '#C9A27A', MID, 2)
rect(px + 50 * k, pgy - 34 * k, 20 * k, 34 * k, TIMBER, MID, 2, rx=3)
rect(px, pgy - fd * k, fw * k, fd * k, 'none', RUST, 3, '8 5')  # collider footprint, drawn on top
line(px - 20, pgy, px + fw * k + 30, pgy, MID, 3)
t(px + fw * k + 70, pgy + 5, 'ground contact', 13)
t(px + fw * k + 70, pgy + 22, '= object position (y)', 13)
t(px + fw * k + 70, pgy - fd * k + 6, 'collider = footprint', 13, fill=RUST)
t(px + fw * k + 70, pgy - fd * k + 22, '(behind the contact line)', 13, fill=RUST)
t(px + fw * k + 70, pgy - hh * k - 44, 'roof / top plane', 13)
t(bx + 18, by + 64, 'Verticals stay vertical; horizontals stay horizontal.', 14)
t(bx + 18, by + 84, 'Front face plus a narrower right side; no vanishing points.', 14)
t(bx + 18, by + 104, 'Art may overhang the footprint up-screen and to the right', 14)
t(bx + 18, by + 124, '(side face), never below the contact line (except shadows,', 14)
t(bx + 18, by + 144, 'steps and decals). Same angle for every object.', 14)

# --- Panel C: registration ---
cx0, cy0, cw, ch = 40, 624, 780, 400
panel(cx0, cy0, cw, ch, 'C. Registration: origin = ground-contact point')
canvas_x, canvas_y, cwid, chei = cx0 + 60, cy0 + 70, 240, 270
rect(canvas_x, canvas_y, cwid, chei, '#FFFFFF', ORBIT, 2, '6 4', op=0.9)
t(canvas_x + cwid / 2, canvas_y - 10, 'runtime PNG canvas (2× texels)', 13, 'middle', fill=ORBIT)
# prop: lamp post
post_x = canvas_x + cwid / 2
contact_y = canvas_y + chei - 34
a(f'<ellipse cx="{post_x + 14}" cy="{contact_y + 6}" rx="46" ry="12" fill="{MID}" opacity="0.28"/>')
rect(post_x - 7, canvas_y + 40, 14, contact_y - canvas_y - 40, TIMBER, MID, 2)
rect(post_x - 30, canvas_y + 30, 60, 22, GOLD, MID, 2, rx=6)
rect(post_x - 26, contact_y - 8, 52, 10, '#7B6A57', MID, 2)
cross(post_x, contact_y)
line(canvas_x + cwid + 16, canvas_y, canvas_x + cwid + 16, contact_y, MID, 1.5, '4 3')
t(canvas_x + cwid + 26, (canvas_y + contact_y) / 2, 'contact row', 13)
t(cx0 + 430, cy0 + 90, 'origin.x = contact column ÷ canvas width', 14)
t(cx0 + 430, cy0 + 112, 'origin.y = contact row ÷ canvas height', 14)
t(cx0 + 430, cy0 + 144, 'Transparent padding is allowed (shadow, glow);', 14)
t(cx0 + 430, cy0 + 166, 'the origin, not the pixels, defines placement.', 14)
t(cx0 + 430, cy0 + 198, 'Never trim exports: paired states, variants,', 14)
t(cx0 + 430, cy0 + 220, 'occluder layers and animation frames share', 14)
t(cx0 + 430, cy0 + 242, 'one canvas and one origin.', 14)
t(cx0 + 430, cy0 + 274, 'Sort anchor = contact point. Collision and', 14)
t(cx0 + 430, cy0 + 296, 'anchors come from geometry, never from', 14)
t(cx0 + 430, cy0 + 318, 'transparent pixels (GUG-010).', 14)

# --- Panel D: lighting ---
dx, dy, dw, dh = 840, 624, 560, 400
panel(dx, dy, dw, dh, 'D. Light: key upper-left, shadows down-right')
lx, ly = dx + 50, dy + 80
a(f'<circle cx="{lx}" cy="{ly}" r="22" fill="{GOLD}" stroke="{MID}" stroke-width="2"/>')
line(lx + 22, ly + 22, lx + 70, ly + 70, MID, 3, marker=True)
t(lx + 40, ly - 6, 'key light: 45° from upper-left (screen space)', 14)
# block with lit top/left, shaded right
bxx, byy, bs = dx + 90, dy + 170, 150
a(f'<ellipse cx="{bxx + bs/2 + 26}" cy="{byy + bs + 18}" rx="{bs/2 + 30}" ry="20" fill="{MID}" opacity="0.30"/>')
rect(bxx, byy + 40, bs, bs - 40, '#C9A27A', MID, 2)
a(f'<polygon points="{bxx},{byy+40} {bxx+bs},{byy+40} {bxx+bs},{byy+bs} " fill="{ORBIT}" opacity="0.30"/>')
rect(bxx, byy, bs, 40, '#F2BD78', MID, 2)
line(bxx + 6, byy + 46, bxx + 6, byy + bs - 6, CREAM, 4)
t(dx + 320, dy + 190, 'Highlights: warm cream / gold on', 14)
t(dx + 320, dy + 210, 'top planes and upper-left edges.', 14)
t(dx + 320, dy + 242, 'Core shadow: cool midnight / orbit', 14)
t(dx + 320, dy + 262, 'on lower-right faces.', 14)
t(dx + 320, dy + 294, 'Contact shadow: separate soft ellipse', 14)
t(dx + 320, dy + 314, 'on the ground-detail layer, offset', 14)
t(dx + 320, dy + 334, 'down-right, midnight at 25–35%.', 14)
t(dx + 320, dy + 366, 'No long cast shadows baked in.', 14)
a('</svg>')
open(sys.argv[1], 'w').write('\n'.join(o))
