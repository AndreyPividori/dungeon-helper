"""Bakarma (Hard) - circle mechanic: one player is targeted and rooted, a big damage circle sits on him.
Everyone else leaves it. Once it has gone off, it becomes the only safe place: everyone back in,
the rest of the room is one-shot."""
import math, sys
from common import *

MARK = (1.0, 0.25, 0.25)
C_R = 118
T_MARK, T_BOOM1, T_FLIP, T_BOOM2 = 1.0, 3.4, 3.7, 5.6
DUR = 8.0

TX, TY = CX, CY - 62           # targeted player (here the tank, in front of the boss)
# role, start, outside spot, back-in spot; the last DPS comes back too late
P = [
    ('T', (TX, TY), None, None),
    ('S', (CX + 36, CY + 64), (CX + 150, CY + 60), (TX + 40, TY + 40)),
    ('D', (CX - 62, CY + 16), (CX - 170, CY - 20), (TX - 52, TY + 20)),
    ('D', (CX + 60, CY - 8), (CX + 175, CY - 70), (TX + 55, TY - 18)),
    ('D', (CX - 26, CY - 50), (CX - 120, CY - 175), None),
]


def keys(p):
    role, st, out, back = p
    if out is None:
        return [(0, *st)]
    k = [(0, *st), (T_MARK + 0.25, *st), (T_MARK + 1.3, *out)]
    if back:
        k += [(T_FLIP + 0.1, *out), (T_FLIP + 1.1, *back)]
    else:
        late = (out[0] + (TX - out[0]) * 0.3, out[1] + (TY - out[1]) * 0.3)
        k += [(T_FLIP + 0.9, *out), (T_BOOM2 + 0.3, *late)]
    return k


def frame(t):
    s, ctx = new_frame()

    # phase A: damage circle on the target
    if T_MARK <= t < T_FLIP:
        a = ease((t - T_MARK) / 0.3)
        if t < T_BOOM1:
            fill = ease((t - T_MARK) / (T_BOOM1 - T_MARK))
            ctx.arc(TX, TY, C_R * a, 0, TAU); ctx.set_source_rgba(*RED, 0.12); ctx.fill()
            ctx.arc(TX, TY, max(0.1, C_R * fill), 0, TAU); ctx.set_source_rgba(*RED, 0.35); ctx.fill()
            ctx.arc(TX, TY, C_R * a, 0, TAU); ctx.set_source_rgba(*RED, 0.95); ctx.set_line_width(3); ctx.stroke()
        else:
            q = ease((t - T_BOOM1) / (T_FLIP - T_BOOM1))
            ctx.arc(TX, TY, C_R, 0, TAU); ctx.set_source_rgba(1, 0.8, 0.8, 0.85 * (1 - q)); ctx.fill()

    # phase B: the circle is now the only safe place
    if T_FLIP <= t < T_BOOM2 + 0.6:
        ctx.save(); ctx.arc(CX, CY, R - 3, 0, TAU); ctx.clip()
        if t < T_BOOM2:
            ramp = 0.08 + 0.4 * ease((t - T_FLIP) / (T_BOOM2 - T_FLIP))
        else:
            ramp = 0.95 - 0.5 * ease((t - T_BOOM2) / 0.6)
        ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        ctx.new_path(); ctx.arc(CX, CY, R - 3, 0, TAU); ctx.new_sub_path(); ctx.arc(TX, TY, C_R, 0, TAU)
        ctx.set_source_rgba(*RED, ramp); ctx.fill()
        ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
        ctx.new_path(); ctx.arc(TX, TY, C_R, 0, TAU); ctx.set_source_rgba(*GREEN, 0.2); ctx.fill_preserve()
        ctx.set_source_rgba(*GREEN, 0.95); ctx.set_line_width(3); ctx.stroke()
        if t >= T_BOOM2:
            q = ease((t - T_BOOM2) / 0.6)
            ctx.new_path(); ctx.arc(TX, TY, C_R + 20 + 380 * q, 0, TAU)
            ctx.set_source_rgba(1, 0.85, 0.85, 0.8 * (1 - q)); ctx.set_line_width(7); ctx.stroke()
        ctx.restore()

    boss(ctx, CX, CY, 'B')

    for p in P:
        x, y = path_pos(keys(p), t)
        dead = p[3] is None and p[2] is not None and t >= T_BOOM2
        player(ctx, x, y, p[0], dead=dead)
        if dead:
            text(ctx, 'pas revenu = one-shot', x + 18, y + 5, 15, INK)

    # marker on the target: crosshair + "rooted"
    if T_MARK <= t < T_FLIP + 0.4:
        a = ease((t - T_MARK) / 0.3) * (1 - ease((t - T_FLIP) / 0.4))
        ctx.new_path(); ctx.arc(TX, TY, 20, 0, TAU); ctx.set_source_rgba(*MARK, a); ctx.set_line_width(2.5); ctx.stroke()
        for ang in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
            ctx.move_to(TX + 14 * math.cos(ang), TY + 14 * math.sin(ang)); ctx.line_to(TX + 26 * math.cos(ang), TY + 26 * math.sin(ang))
        ctx.stroke()
        text(ctx, 'ciblé, immobilisé', TX, TY - 32, 15, MARK, align='center', alpha=a)

    top = 'BERCEAU DE NIHILITY · BAKARMA · HARD'
    if t < T_MARK:
        header(ctx, top, 'Un joueur va être ciblé', 'Bakarma vise un joueur et l’immobilise (souvent le tank)')
    elif t < T_BOOM1:
        header(ctx, top, 'Gros cercle sur lui : tous dehors', 'Seul le joueur ciblé reste dedans', 'étape 1/2', RED)
    elif t < T_BOOM2:
        header(ctx, top, 'Explosé : tous DEDANS', 'Le cercle devient la seule zone sûre', 'étape 2/2', GREEN)
    elif t < T_BOOM2 + 0.8:
        header(ctx, top, 'Le reste de la salle explose', 'Hors du cercle = one-shot', 'étape 2/2', RED)
    else:
        header(ctx, top, 'Mécanique passée, on reprend')

    legend(ctx, ROLE_LEGEND + [('sq', (*GREEN, 0.5), 'zone sûre'), ('sq', (*RED, 0.6), 'dégâts')], NOTE)
    return s


if __name__ == '__main__':
    print(render(frame, DUR, sys.argv[1], sys.argv[2]))
