"""Veltiras - Supernova Explosion: meteors fall (yellow ground markers); four players get a coloured orb
(red, yellow, blue, green) and must stand in the circle of the same colour, otherwise one-shot."""
import math, random, sys
from common import *

METEOR = (1.0, 0.68, 0.18)
COLS = {'rouge': (1.0, 0.33, 0.33), 'jaune': (1.0, 0.86, 0.25), 'bleue': (0.35, 0.6, 1.0), 'verte': (0.35, 0.9, 0.5)}
Z_R = 30

T_MARK, T_RES = 1.2, 6.6
DUR = 9.0

ZONES = {}
for name, ang in (('rouge', -135), ('jaune', -45), ('bleue', 45), ('verte', 135)):
    a = math.radians(ang)
    ZONES[name] = (CX + 185 * math.cos(a), CY + 185 * math.sin(a))
Z_LINE = 4

# players: role, start, colour of the orb they receive (None = not marked); paths cross on purpose
START = {'T': (CX, CY - 62), 'S': (CX - 60, CY + 66), 'D1': (CX + 66, CY + 40), 'D2': (CX - 80, CY - 24),
         'D3': (CX + 40, CY - 80)}
P = [
    ('T', 'T', None),
    ('S', 'S', 'jaune'),
    ('D', 'D1', 'rouge'),
    ('D', 'D2', 'bleue'),
    ('D', 'D3', 'verte'),
]


def keys(p):
    sx, sy = START[p[1]]
    if p[2] is None:
        return [(0, sx, sy)]
    zx, zy = ZONES[p[2]]
    return [(0, sx, sy), (T_MARK + 0.6, sx, sy), (T_MARK + 2.6, zx, zy)]


# meteors: (spawn time, x, y); keep them off the players' paths
def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    L = dx * dx + dy * dy
    u = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - (ax + u * dx), py - (ay + u * dy))


random.seed(7)
METEORS = []
segs = [(keys(p)[0][1:], keys(p)[-1][1:]) for p in P]
tt = 0.2
while tt < T_RES - 0.6 and len(METEORS) < 40:
    for _ in range(3):
        for _try in range(60):
            ang = random.uniform(0, TAU); rr = random.uniform(70, R - 40)
            x, y = CX + rr * math.cos(ang), CY + rr * math.sin(ang)
            ok = all(seg_dist(x, y, a[0], a[1], b[0], b[1]) > 62 for a, b in segs)
            ok = ok and all(math.hypot(x - zx, y - zy) > 70 for zx, zy in ZONES.values())
            ok = ok and math.hypot(x - CX, y - CY) > 80
            if ok:
                METEORS.append((tt, x, y))
                break
    tt += 1.1


def frame(t):
    s, ctx = new_frame()

    # meteor markers then impacts
    for (t0, x, y) in METEORS:
        if t0 <= t < t0 + 1.3:
            q = (t - t0) / 1.0
            if q < 1:
                ctx.arc(x, y, 34, 0, TAU); ctx.set_source_rgba(*METEOR, 0.10 + 0.25 * ease(q)); ctx.fill()
                ctx.arc(x, y, 34 * ease(q) + 0.1, 0, TAU); ctx.set_source_rgba(*METEOR, 0.25); ctx.fill()
                ctx.set_dash([6, 5]); ctx.arc(x, y, 34, 0, TAU); ctx.set_source_rgba(*METEOR, 0.95); ctx.set_line_width(2); ctx.stroke()
                ctx.set_dash([])
            else:
                k = ease((t - t0 - 1.0) / 0.3)
                ctx.arc(x, y, 34 + 14 * k, 0, TAU); ctx.set_source_rgba(1, 0.6, 0.2, 0.85 * (1 - k)); ctx.fill()

    # coloured circles on the map
    if t >= T_MARK:
        a = ease((t - T_MARK) / 0.4)
        for name, (zx, zy) in ZONES.items():
            c = COLS[name]
            ctx.arc(zx, zy, Z_R * a, 0, TAU); ctx.set_source_rgba(*c, 0.28); ctx.fill()
            ctx.arc(zx, zy, Z_R * a, 0, TAU); ctx.set_source_rgba(*c, 1); ctx.set_line_width(Z_LINE); ctx.stroke()

    boss(ctx, CX, CY, 'V')

    for p in P:
        x, y = path_pos(keys(p), t)
        player(ctx, x, y, p[0])
        if p[2] and T_MARK <= t < T_RES + 0.5:
            c = COLS[p[2]]
            a = ease((t - T_MARK) / 0.4)
            bob = 2 * math.sin(t * 5)
            oy = y - 26 + bob
            if t >= T_RES:
                q = ease((t - T_RES) / 0.5)
                ctx.arc(x, y, 14 + 40 * q, 0, TAU); ctx.set_source_rgba(*c, 0.9 * (1 - q)); ctx.set_line_width(5); ctx.stroke()
                a *= 1 - q
            ctx.arc(x, oy, 9 * a + 0.01, 0, TAU); ctx.set_source_rgba(*c, 1); ctx.fill()
            ctx.arc(x, oy, 9 * a + 0.01, 0, TAU); ctx.set_source_rgba(1, 1, 1, 0.8 * a); ctx.set_line_width(1.5); ctx.stroke()

    top = 'BERCEAU DE NIHILITY · VELTIRAS · SUPERNOVA EXPLOSION'
    if t < T_MARK:
        header(ctx, top, 'Des météores tombent', 'Les cercles jaunes au sol montrent où ils vont frapper')
    elif t < T_MARK + 2.8:
        header(ctx, top, 'Orbe sur vous : allez dans sa couleur', '4 joueurs marqués : rouge, jaune, bleue, verte')
    elif t < T_RES:
        header(ctx, top, 'Restez dans votre cercle', 'Hors de son cercle de couleur = one-shot',
               f'{max(0.0, T_RES - t):.1f} s', RED)
    else:
        header(ctx, top, 'Chacun dans sa couleur : sauvés', 'Évitez toujours les cercles jaunes en vous déplaçant')

    legend(ctx, ROLE_LEGEND + [('sq', (*METEOR, 0.6), 'météore (pointillés)')], NOTE)
    return s


if __name__ == '__main__':
    print(len(METEORS), 'meteors')
    print(render(frame, DUR, sys.argv[1], sys.argv[2]))
