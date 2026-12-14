"""Veltiras - Nebula Collapse: a filling zone follows each marked player; bring it under an orb,
at 80 % it locks so the player can leave, at 100 % it explodes and destroys the orb inside."""
import math, sys
from common import *

ORB = (0.24, 0.36, 0.78)
ZONE = (0.55, 0.75, 1.0)
LOCK = (1.0, 0.85, 0.35)
Z_R = 38

T_ORBS, T_ZONES, T_LOCK, T_BOOM = 0.3, 1.5, 4.6, 6.1
DUR = 8.6

# three orbs
ORBS = [(CX + 165 * math.cos(math.radians(a)), CY + 165 * math.sin(math.radians(a))) for a in (-145, -35, 95)]
UNDER = [(x, y + 16) for x, y in ORBS]      # players stand just under the floating orb


def away(o, d=78):
    """safe spot after the lock: step outward-ish from the orb"""
    ang = math.atan2(o[1] - CY, o[0] - CX) + 0.9
    return o[0] + d * math.cos(ang), o[1] + d * math.sin(ang)


# role, keyframes; marked players carry a zone (index of the orb they take)
P = [
    ('T', [(0, CX, CY - 62)], None),
    ('S', [(0, CX + 18, CY + 70), (T_ZONES + 0.3, CX + 18, CY + 70)], None),
    ('D', [(0, CX - 70, CY + 20), (T_ZONES + 0.2, CX - 70, CY + 20), (T_ZONES + 1.6, *UNDER[0]),
           (T_LOCK + 0.1, *UNDER[0]), (T_LOCK + 0.8, *away(ORBS[0]))], 0),
    ('D', [(0, CX + 72, CY + 10), (T_ZONES + 0.2, CX + 72, CY + 10), (T_ZONES + 1.5, *UNDER[1]),
           (T_LOCK + 0.1, *UNDER[1]), (T_LOCK + 0.8, *away(ORBS[1]))], 1),
    ('D', [(0, CX - 30, CY + 95), (T_ZONES + 0.2, CX - 30, CY + 95), (T_ZONES + 1.3, *UNDER[2]),
           (T_LOCK + 0.1, *UNDER[2]), (T_LOCK + 0.8, *away(ORBS[2]))], 2),
]


def fill_at(t):
    if t < T_ZONES:
        return 0.0
    if t < T_LOCK:
        return 0.8 * (t - T_ZONES) / (T_LOCK - T_ZONES)
    return min(1.0, 0.8 + 0.2 * (t - T_LOCK) / (T_BOOM - T_LOCK))


def zone_center(p, t):
    keys = p[1]
    return path_pos(keys, min(t, T_LOCK))


def frame(t):
    s, ctx = new_frame()
    f = fill_at(t)

    # zones on the ground (under the orbs)
    if T_ZONES <= t < T_BOOM + 0.6:
        for p in P:
            if p[2] is None:
                continue
            zx, zy = zone_center(p, t)
            appear = ease((t - T_ZONES) / 0.3)
            if t < T_BOOM:
                ctx.arc(zx, zy, Z_R * appear, 0, TAU); ctx.set_source_rgba(*ZONE, 0.12); ctx.fill()
                ctx.arc(zx, zy, max(0.1, Z_R * appear * f), 0, TAU); ctx.set_source_rgba(*ZONE, 0.45); ctx.fill()
                locked = t >= T_LOCK
                ctx.arc(zx, zy, Z_R * appear, 0, TAU)
                ctx.set_source_rgba(*(LOCK if locked else ZONE), 0.95); ctx.set_line_width(3 if locked else 2); ctx.stroke()
            else:
                q = ease((t - T_BOOM) / 0.6)
                ctx.arc(zx, zy, Z_R * (1 + 0.9 * q), 0, TAU); ctx.set_source_rgba(1, 0.95, 0.8, 0.85 * (1 - q)); ctx.fill()

    boss(ctx, CX, CY, 'V')

    for p in P:
        x, y = path_pos(p[1], t)
        player(ctx, x, y, p[0])

    # orbs (float, vanish when their zone explodes)
    for i, (ox, oy) in enumerate(ORBS):
        a = ease((t - T_ORBS - 0.15 * i) / 0.4)
        if t >= T_BOOM:
            a *= 1 - ease((t - T_BOOM) / 0.35)
        if a <= 0.01:
            continue
        bob = 3 * math.sin(t * 3 + i)
        ctx.arc(ox, oy - 4 + bob, 22 * a, 0, TAU); ctx.set_source_rgba(*ORB, 0.25); ctx.fill()
        ctx.arc(ox, oy - 4 + bob, 15 * a, 0, TAU); ctx.set_source_rgba(0.05, 0.06, 0.16, 1); ctx.fill()
        ctx.arc(ox, oy - 4 + bob, 15 * a, 0, TAU); ctx.set_source_rgba(*ORB, 1); ctx.set_line_width(3); ctx.stroke()

    # percent label on the first zone
    if T_ZONES + 0.3 <= t < T_BOOM:
        zx, zy = zone_center(P[2], t)
        lab = f'{int(round(f * 100))} %' + ('  figée' if t >= T_LOCK else '')
        text(ctx, lab, zx, zy - Z_R - 10, 15, LOCK if t >= T_LOCK else ZONE, align='center')

    top = 'BERCEAU DE NIHILITY · VELTIRAS · NEBULA COLLAPSE'
    if t < T_ZONES:
        header(ctx, top, '3 orbes apparaissent', 'Veltiras fait apparaître des orbes sombres dans la salle')
    elif t < T_LOCK:
        header(ctx, top, 'Amenez votre zone sous une orbe', 'La zone sous vos pieds vous suit et se remplit',
               f'{int(round(f * 100))} %', ZONE)
    elif t < T_BOOM:
        header(ctx, top, 'À 80 %, elle se fige : sortez', "À 100 %, elle explose et détruit l'orbe",
               f'{int(round(f * 100))} %', LOCK)
    elif t < T_BOOM + 1.0:
        header(ctx, top, 'Explosion : orbes détruites', 'Une zone par orbe, 3 orbes au total', '100 %', RED)
    else:
        header(ctx, top, '3 orbes détruites, on reprend')

    legend(ctx, ROLE_LEGEND + [('sq', (*ORB, 1), 'orbe'), ('sq', (*ZONE, 0.6), 'zone qui se remplit')], NOTE)
    return s


if __name__ == '__main__':
    print(render(frame, DUR, sys.argv[1], sys.argv[2]))
