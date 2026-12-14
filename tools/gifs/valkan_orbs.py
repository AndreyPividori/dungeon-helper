"""Valkan ~33 %: everyone must be in melee range BEFORE two orbs appear. The orbs circle him in opposite
directions (one clockwise, one counter-clockwise), one a bit further out than the other, until the kill.
Outside the orbs = death, in their path = very heavy damage, between the boss and the orbs = safe."""
import math, sys
from common import *

ORBC = (0.95, 0.55, 0.25)
BXc, BYc = (RX0 + RX1) / 2, (RY0 + RY1) / 2
ORB_R = 17
ORBS = [(112, 1.7, -0.3), (160, -1.25, 2.4)]          # radius, angular speed (+ = clockwise), start angle
SAFE = ORBS[0][0] - ORB_R
DANGER_OUT = ORBS[1][0] + ORB_R
T_ORB = 2.6
T_DEAD = T_ORB + 0.5
DUR = 10.0

REST = {'T': (BXc, BYc - 58), 'S': (BXc + 150, BYc + 175), 'D1': (BXc - 180, BYc + 60), 'D2': (BXc + 195, BYc - 30),
        'D3': (BXc - 95, BYc - 200)}
MELEE = {'T': (BXc, BYc - 58), 'S': (BXc + 30, BYc + 55), 'D1': (BXc - 58, BYc + 18), 'D2': (BXc + 58, BYc - 12),
         'D3': (BXc - 30, BYc - 52)}
P = [('T', 'T'), ('S', 'S'), ('D', 'D1'), ('D', 'D2'), ('D', 'D3')]   # D3 is late


def keys(p):
    rx, ry = REST[p[1]]
    mx, my = MELEE[p[1]]
    if p[1] == 'T':
        return [(0, rx, ry)]
    if p[1] == 'D3':                       # starts too late: still outside when the orbs appear
        return [(0, rx, ry), (2.2, rx, ry), (4.5, rx + (mx - rx) * 0.25, ry + (my - ry) * 0.25)]
    return [(0, rx, ry), (0.5, rx, ry), (2.0, mx, my)]


def orbit_arrow(ctx, r, ang, cw, a):
    # small arrowhead on the orbit showing the direction of travel
    x, y = BXc + r * math.cos(ang), BYc + r * math.sin(ang)
    s = 1 if cw else -1
    tx, ty = -math.sin(ang) * s, math.cos(ang) * s
    nx, ny = math.cos(ang), math.sin(ang)
    ctx.new_path()
    ctx.move_to(x + tx * 10, y + ty * 10)
    ctx.line_to(x + nx * 6 - tx * 2, y + ny * 6 - ty * 2)
    ctx.line_to(x - nx * 6 - tx * 2, y - ny * 6 - ty * 2)
    ctx.close_path(); ctx.set_source_rgba(*ORBC, a); ctx.fill()


def frame(t):
    s, ctx = new_rect_frame()
    a = ease((t - T_ORB) / 0.5)

    # before the orbs: melee target circle
    if 0.4 <= t < T_ORB + 0.3:
        la = ease((t - 0.4) / 0.4) * (1 - ease((t - T_ORB) / 0.3))
        ctx.set_dash([7, 6]); ctx.arc(BXc, BYc, SAFE, 0, TAU)
        ctx.set_source_rgba(*GREEN, 0.9 * la); ctx.set_line_width(2.5); ctx.stroke(); ctx.set_dash([])
        text(ctx, 'corps à corps', BXc, BYc + SAFE + 22, 15, GREEN, align='center', alpha=la)

    # zones once the orbs are out
    if t >= T_ORB:
        rounded_rect(ctx, RX0, RY0, RX1, RY1, 18); ctx.clip()
        ramp = 0.85 - 0.45 * ease((t - T_ORB) / 0.8)
        ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        rounded_rect(ctx, RX0, RY0, RX1, RY1, 18); ctx.new_sub_path(); ctx.arc(BXc, BYc, DANGER_OUT, 0, TAU)
        ctx.set_source_rgba(*RED, ramp * a); ctx.fill()
        ctx.new_path(); ctx.arc(BXc, BYc, DANGER_OUT, 0, TAU); ctx.new_sub_path(); ctx.arc(BXc, BYc, SAFE, 0, TAU)
        ctx.set_source_rgba(*ORBC, 0.26 * a); ctx.fill()
        ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
        ctx.new_path(); ctx.arc(BXc, BYc, SAFE, 0, TAU); ctx.set_source_rgba(*GREEN, 0.16 * a); ctx.fill_preserve()
        ctx.set_source_rgba(*GREEN, 0.9 * a); ctx.set_line_width(2.5); ctx.stroke()
        ctx.reset_clip()
        for r, w, a0 in ORBS:
            ctx.arc(BXc, BYc, r, 0, TAU); ctx.set_source_rgba(*ORBC, 0.35 * a); ctx.set_line_width(1.5); ctx.stroke()
        la = ease((t - T_ORB - 0.4) / 0.4)
        text(ctx, 'dehors = mort', RX0 + 20, RY1 - 20, 16, INK, alpha=la)

    boss(ctx, BXc, BYc, 'V')

    # two orbs, opposite directions, different distances
    if t >= T_ORB:
        tt = t - T_ORB
        for i, (r, w, a0) in enumerate(ORBS):
            ang = a0 + w * tt
            for k in range(1, 4):                      # direction arrows trailing ahead of the orb
                orbit_arrow(ctx, r, ang + math.copysign(0.55 * k, w), w > 0, 0.55 * a)
            ox, oy = BXc + r * math.cos(ang), BYc + r * math.sin(ang)
            ctx.arc(ox, oy, (ORB_R + 8) * a, 0, TAU); ctx.set_source_rgba(*ORBC, 0.3); ctx.fill()
            ctx.arc(ox, oy, ORB_R * a + 0.01, 0, TAU); ctx.set_source_rgba(*ORBC, 1); ctx.fill()
            ctx.arc(ox, oy, ORB_R * a + 0.01, 0, TAU); ctx.set_source_rgba(1, 1, 1, 0.7); ctx.set_line_width(1.5); ctx.stroke()
        la = ease((t - T_ORB - 0.4) / 0.4)

    for p in P:
        x, y = path_pos(keys(p), t)
        dead = p[1] == 'D3' and t >= T_DEAD
        player(ctx, x, y, p[0], dead=dead)
        if dead:
            text(ctx, 'arrivé trop tard', x + 18, y + 5, 15, INK)

    top = 'BERCEAU DE NIHILITY · VALKAN · ~33 %'
    if t < T_ORB:
        header(ctx, top, 'Tous au corps à corps, maintenant', 'Il faut être collé à Valkan AVANT l’apparition des orbes')
    elif t < T_ORB + 2.4:
        header(ctx, top, 'Deux orbes, deux sens opposés', 'Une proche en sens horaire, une plus loin en sens inverse')
    else:
        header(ctx, top, 'Restez collés jusqu’au kill', 'Dehors = mort · sur le passage des orbes = très gros dégâts')

    legend(ctx, ROLE_LEGEND + [('sq', (*ORBC, 0.9), 'orbes'), ('sq', (*GREEN, 0.5), 'zone sûre')], NOTE)
    return s


if __name__ == '__main__':
    print(render(frame, DUR, sys.argv[1], sys.argv[2]))
