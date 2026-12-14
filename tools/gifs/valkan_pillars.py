"""Valkan ~66 %: teleports to one end of the room, red/blue crystals appear at random spots. He takes a red or
blue aura and marks a player (red eye), then after ~2 s charges at that player and ends up in a crystal.
The player either hides behind a crystal of the aura's colour, or stands in front of it and dodges.
The next charge starts from where he stopped. Three charges; crystal left or wrong colour = wipe."""
import math, sys
from common import *

CRED = (1.0, 0.33, 0.38)
CBLUE = (0.35, 0.6, 1.0)
EYE = (1.0, 0.25, 0.25)
BAND = 28

B0 = ((RX0 + RX1) / 2, RY0 + 52)             # end of the room after the teleport
T_TP0, T_TP1, T_PIL = 0.6, 1.2, 1.3
CYC0, CYC = 2.6, 3.4
SEQ = ['rouge', 'bleu', 'rouge']
FEM = {'rouge': 'rouge', 'bleu': 'bleue'}
CRYS = [('rouge', 200, 470), ('bleu', 452, 330), ('rouge', 300, 592)]
TARGET_CRYSTAL = [0, 1, 2]
MODE = ['derrière', 'devant', 'derrière']    # how the target plays each charge
DUR = CYC0 + 3 * CYC + 1.6


def col(name):
    return CRED if name == 'rouge' else CBLUE


def unit(ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    L = math.hypot(dx, dy)
    return dx / L, dy / L


# boss start / stop for every charge (he stops in the crystal; the next charge starts from there)
STARTS, STOPS, SPOTS, DODGES = [], [], [], []
bx, by = B0
for k in range(3):
    _, cx, cy = CRYS[TARGET_CRYSTAL[k]]
    ux, uy = unit(bx, by, cx, cy)
    stop = (cx - 34 * ux, cy - 34 * uy)
    if MODE[k] == 'derrière':
        spot = (cx + 52 * ux, cy + 52 * uy)
        dodge = spot
    else:
        spot = (cx - 62 * ux, cy - 62 * uy)
        dodge = (spot[0] + 58 * uy, spot[1] - 58 * ux)     # side step out of the line
    STARTS.append((bx, by)); STOPS.append(stop); SPOTS.append(spot); DODGES.append(dodge)
    bx, by = stop

# players: role, start position, charge they are targeted on (None = never)
P = [('T', (480, 640), None), ('S', (500, 450), 1), ('D', (130, 640), 0), ('D', (420, 660), 2), ('D', (125, 220), None)]


def keys(p):
    role, st, k = p
    if k is None:
        return [(0, *st)]
    t0 = CYC0 + k * CYC
    ks = [(0, *st), (t0 + 0.3, *st), (t0 + 1.4, *SPOTS[k])]
    if MODE[k] == 'devant':
        ks += [(t0 + 2.15, *SPOTS[k]), (t0 + 2.45, *DODGES[k])]
    return ks


def boss_pos(t):
    if t < CYC0:
        return B0
    k = min(2, int((t - CYC0) // CYC))
    local = t - CYC0 - k * CYC
    sx, sy = STARTS[k]
    ex, ey = STOPS[k]
    q = ease((local - 2.4) / 0.35)
    return sx + (ex - sx) * q, sy + (ey - sy) * q


def crystal(ctx, x, y, c, a=1.0, shatter=0.0):
    if shatter > 0:
        for i in range(7):
            ang = i * TAU / 7 + 0.3
            d = 10 + 60 * shatter
            fx, fy = x + d * math.cos(ang), y + d * math.sin(ang) - 10
            ctx.save(); ctx.translate(fx, fy); ctx.rotate(ang * 3 + shatter * 4)
            ctx.move_to(0, -6); ctx.line_to(4, 0); ctx.line_to(0, 6); ctx.line_to(-4, 0); ctx.close_path()
            ctx.set_source_rgba(*c, 1 - shatter); ctx.fill(); ctx.restore()
        return
    ctx.new_path(); ctx.arc(x, y, 28 * a, 0, TAU); ctx.set_source_rgba(*c, 0.18 * a); ctx.fill()
    ctx.save(); ctx.translate(x, y - 8)
    ctx.scale(max(a, 0.01), max(a, 0.01))
    ctx.move_to(0, -28); ctx.line_to(12, -8); ctx.line_to(8, 20); ctx.line_to(-8, 20); ctx.line_to(-12, -8); ctx.close_path()
    ctx.set_source_rgba(*c, 0.95); ctx.fill_preserve()
    ctx.set_source_rgba(1, 1, 1, 0.7); ctx.set_line_width(1.5); ctx.stroke()
    ctx.move_to(0, -28); ctx.line_to(0, 20); ctx.set_source_rgba(1, 1, 1, 0.35); ctx.stroke()
    ctx.restore()


def eye(ctx, x, y, a):
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55)
    ctx.new_path(); ctx.arc(0, 0, 13, 0, TAU); ctx.restore()
    ctx.set_source_rgba(*EYE, a); ctx.fill()
    ctx.arc(x, y, 4, 0, TAU); ctx.set_source_rgba(0.1, 0, 0, a); ctx.fill()


def frame(t):
    s, ctx = new_rect_frame()

    k = int((t - CYC0) // CYC) if CYC0 <= t < CYC0 + 3 * CYC else -1
    local = (t - CYC0) - k * CYC if k >= 0 else 0
    target = next((p for p in P if p[2] == k), None) if k >= 0 else None

    # charge telegraph (aimed at the target, locked just before the dash) and dash streak
    if k >= 0:
        c = col(SEQ[k])
        sx, sy = STARTS[k]
        aim = path_pos(keys(target), min(t, CYC0 + k * CYC + 2.1))
        ux, uy = unit(sx, sy, *aim)
        _, cx, cy = CRYS[TARGET_CRYSTAL[k]]
        L = max(math.hypot(aim[0] - sx, aim[1] - sy), math.hypot(cx - sx, cy - sy)) + 34
        ang = math.atan2(uy, ux)
        if 0.6 <= local < 2.4:
            ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.rectangle(0, -BAND, L, 2 * BAND); ctx.restore()
            ctx.set_source_rgba(*c, 0.10 + 0.25 * ease((local - 0.6) / 1.8)); ctx.fill_preserve()
            ctx.set_source_rgba(*c, 0.85); ctx.set_line_width(2); ctx.stroke()
        elif 2.4 <= local < 3.1:
            q = ease((local - 2.4) / 0.7)
            ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.rectangle(0, -BAND, L, 2 * BAND); ctx.restore()
            ctx.set_source_rgba(1, 1, 1, 0.6 * (1 - q)); ctx.fill()

    # crystals (random spots), broken by the charge in order
    for i, (name, px, py) in enumerate(CRYS):
        a = ease((t - T_PIL - 0.12 * i) / 0.45)
        if i in TARGET_CRYSTAL:
            broken_at = CYC0 + TARGET_CRYSTAL.index(i) * CYC + 2.72
            if t >= broken_at:
                if t < broken_at + 0.6:
                    crystal(ctx, px, py, col(name), shatter=ease((t - broken_at) / 0.6))
                continue
        crystal(ctx, px, py, col(name), a)

    # boss
    if t < T_TP0:
        boss(ctx, CX, CY, 'V')
    elif t < T_TP1:
        q = (t - T_TP0) / (T_TP1 - T_TP0)
        boss(ctx, CX, CY, 'V', 1 - ease(q * 2))
        boss(ctx, *B0, 'V', ease(q * 2 - 1))
    else:
        bx, by = boss_pos(t)
        if k >= 0 and local < 3.0:
            c = col(SEQ[k])
            pulse = 0.5 + 0.5 * math.sin(t * 8)
            ctx.new_path(); ctx.arc(bx, by, 44 + 3 * pulse, 0, TAU); ctx.set_source_rgba(*c, 0.9); ctx.set_line_width(5); ctx.stroke()
            ctx.arc(bx, by, 52 + 4 * pulse, 0, TAU); ctx.set_source_rgba(*c, 0.35); ctx.set_line_width(4); ctx.stroke()
        boss(ctx, bx, by, 'V')

    # players
    for p in P:
        x, y = path_pos(keys(p), t)
        player(ctx, x, y, p[0])
        if p[2] is not None and k == p[2]:
            if 0.25 <= local < 2.9:
                eye(ctx, x, y - 26, ease((local - 0.25) / 0.3))
            if 1.4 <= local < 3.2:
                la = ease((local - 1.4) / 0.3)
                if MODE[k] == 'derrière':
                    lab = 'caché derrière'
                else:
                    lab = 'devant' if local < 2.15 else 'esquive !'
                text(ctx, lab, x + 18, y + 18, 14, INK, alpha=la)

    top = 'BERCEAU DE NIHILITY · VALKAN · ~66 %'
    if t < T_TP1:
        header(ctx, top, 'Valkan se téléporte au bout de la salle')
    elif t < CYC0:
        header(ctx, top, 'Des cristaux apparaissent au hasard', 'Rouges ou bleus, n’importe où dans la salle')
    elif k >= 0:
        c = col(SEQ[k])
        right = f'charge {k + 1}/3'
        if local < 0.6:
            header(ctx, top, f'Aura {FEM[SEQ[k]]}, œil sur un joueur', 'Valkan va foncer sur le joueur ciblé', right, c)
        elif local < 2.4:
            if MODE[k] == 'derrière':
                header(ctx, top, f'Derrière un cristal {SEQ[k]}', 'Valkan fonce sur vous et finit dans le cristal', right, c)
            else:
                header(ctx, top, f'Devant un cristal {SEQ[k]} : esquive', 'Esquivez au dernier moment, il finit dans le cristal', right, c)
        else:
            header(ctx, top, 'Cristal brisé', 'La charge suivante part de là où il s’est arrêté', right, c)
    else:
        header(ctx, top, '3 cristaux brisés dans l’ordre : OK', 'Cristal oublié ou mauvaise couleur = wipe')

    legend(ctx, ROLE_LEGEND + [('sq', (*CRED, 0.9), 'cristal / aura rouge'), ('sq', (*CBLUE, 0.9), 'bleu')], NOTE)
    return s


if __name__ == '__main__':
    print(render(frame, DUR, sys.argv[1], sys.argv[2]))
