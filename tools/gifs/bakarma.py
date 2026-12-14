"""Schematic animation: Afflicted Bakarma (Cradle of Nihility, Hard).
Phase 1: four successive safe cones (about 1 s to get in, then everything outside explodes).
Phase 2 (Hard): Bakarma teleports to the edge of the room; only melee range around him is safe."""
import math, os, sys
import cairocffi as cairo

W, H = 640, 780
FPS = 20
CX, CY, R = 320, 420, 250
OUT = sys.argv[1] if len(sys.argv) > 1 else 'frames'
os.makedirs(OUT, exist_ok=True)

BG = (0.071, 0.051, 0.086)
FLOOR = (0.118, 0.086, 0.149)
EDGE = (0.27, 0.21, 0.33)
INK = (0.94, 0.91, 0.95)
MUT = (0.66, 0.61, 0.68)
RED = (1.0, 0.30, 0.38)
GREEN = (0.37, 0.88, 0.56)
BOSS = (0.55, 0.36, 0.93)
BLADE = (0.86, 0.83, 1.0)
GREY = (0.6, 0.6, 0.6)
ROLES = {'T': (0.48, 0.65, 1.0), 'S': (0.44, 0.86, 0.61), 'D': (1.0, 0.49, 0.60)}
TAU = 2 * math.pi

# ---- timeline -------------------------------------------------------------
HALF = math.radians(22.5)        # each cone = 45 degrees (1h30 on a clock face)
WAVE0, WAVE_LEN, NW, HOLD = 3.0, 1.4, 4, 1.0
THETA0 = -math.pi / 2            # first cone at the top
STEP = math.radians(45)          # next cone glued to the previous one, clockwise (direction of the swords)
WAVES_END = WAVE0 + NW * WAVE_LEN            # 8.6
TP0, TP1 = WAVES_END, WAVES_END + 0.4        # teleport to the edge
COL_HIT = TP1 + 1.7                          # collapse explosion
COL_END = COL_HIT + 0.5
DUR = COL_END + 1.6
EDGE_ANG = math.radians(200)                 # where he lands (left edge)
BX, BY = CX + (R - 58) * math.cos(EDGE_ANG), CY + (R - 58) * math.sin(EDGE_ANG)
SAFE_R = 78                                  # melee safe zone around him

# role, angle offset in cone, radius, scattered start angle, start radius, melee slot angle offset
PLAYERS = [('T', -0.16, 122, 2.4, 170, -0.35), ('S', 0.00, 168, 0.6, 200, 0.30),
           ('D', 0.17, 126, 3.6, 120, -1.00), ('D', -0.11, 214, 1.5, 215, 0.95),
           ('D', 0.11, 214, 5.0, 190, None)]      # last DPS stays put on the Hard phase


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def wave_index(t):
    if t < WAVE0:
        return -1
    return min(NW - 1, int((t - WAVE0) // WAVE_LEN))


def cone_angle(k):
    return THETA0 + STEP * k


def cone_slot(p, k):
    role, da, r, a0, r0, _ = p
    if k < 0:
        return CX + r0 * math.cos(a0), CY + r0 * math.sin(a0), a0, r0
    a = cone_angle(k) + da
    return CX + r * math.cos(a), CY + r * math.sin(a), a, r


def melee_slot(p):
    inward = math.atan2(CY - BY, CX - BX)
    a = inward + p[5]
    d = 56
    return BX + d * math.cos(a), BY + d * math.sin(a)


def player_pos(p, t):
    if t < WAVE0:
        return cone_slot(p, -1)[:2]
    if t < TP1 or p[5] is None:
        k = wave_index(t)
        local = min(t, WAVES_END) - WAVE0 - k * WAVE_LEN
        x1, y1, a1, r1 = cone_slot(p, k - 1)
        x2, y2, a2, r2 = cone_slot(p, k)
        q = ease((local - 0.12) / 0.6)
        diff = (a2 - a1 + math.pi) % TAU - math.pi      # run around the boss, not through him
        a, r = a1 + diff * q, r1 + (r2 - r1) * q
        return CX + r * math.cos(a), CY + r * math.sin(a)
    sx, sy = cone_slot(p, NW - 1)[:2]
    mx, my = melee_slot(p)
    q = ease((t - TP1 - 0.15) / 0.9)
    return sx + (mx - sx) * q, sy + (my - sy) * q


def text(ctx, s, x, y, size, color, weight=cairo.FONT_WEIGHT_BOLD, align='left', alpha=1.0):
    ctx.select_font_face('Inter', cairo.FONT_SLANT_NORMAL, weight)
    ctx.set_font_size(size)
    xb, yb, tw, th, xa, ya = ctx.text_extents(s)
    if align == 'center':
        x -= tw / 2 + xb
    elif align == 'right':
        x -= tw + xb
    ctx.set_source_rgba(*color, alpha)
    ctx.move_to(x, y)
    ctx.show_text(s)
    ctx.new_path()
    return tw


def annulus(ctx, r0, r1, a0, a1):
    ctx.new_path()
    ctx.arc(CX, CY, r1, a0, a1)
    ctx.arc_negative(CX, CY, r0, a1, a0)
    ctx.close_path()


def draw_sword(ctx, ang, orbit, scale):
    scale = max(scale, 0.01)
    ctx.save()
    ctx.translate(CX + orbit * math.cos(ang), CY + orbit * math.sin(ang))
    ctx.rotate(ang)
    ctx.scale(scale, scale)
    ctx.new_path()
    ctx.move_to(-6, -4); ctx.line_to(40, -3); ctx.line_to(50, 0); ctx.line_to(40, 3); ctx.line_to(-6, 4); ctx.close_path()
    ctx.set_source_rgba(*BLADE, 0.95); ctx.fill_preserve()
    ctx.set_source_rgba(1, 1, 1, 0.6); ctx.set_line_width(1); ctx.stroke()
    ctx.rectangle(-10, -9, 5, 18); ctx.set_source_rgba(*BOSS, 1); ctx.fill()
    ctx.restore()


def curved_arrow(ctx, r, a0, a1, alpha):
    ctx.new_path()
    ctx.arc(CX, CY, r, a0, a1)
    ctx.set_source_rgba(1, 1, 1, alpha); ctx.set_line_width(3); ctx.stroke()
    hx, hy = CX + r * math.cos(a1), CY + r * math.sin(a1)
    tx, ty = -math.sin(a1), math.cos(a1)
    nx, ny = math.cos(a1), math.sin(a1)
    ctx.new_path()
    ctx.move_to(hx + tx * 12, hy + ty * 12)
    ctx.line_to(hx + nx * 8, hy + ny * 8)
    ctx.line_to(hx - nx * 8, hy - ny * 8)
    ctx.close_path(); ctx.fill()


def draw_boss(ctx, x, y, a):
    if a <= 0.01:
        return
    ctx.arc(x, y, 38 * a, 0, TAU); ctx.set_source_rgba(*BOSS, 0.25 * a); ctx.fill()
    ctx.arc(x, y, 28 * a, 0, TAU); ctx.set_source_rgba(*BOSS, a); ctx.fill()
    if a > 0.5:
        text(ctx, 'B', x, y + 8, 22, (1, 1, 1), align='center', alpha=a)


def cross(ctx, x, y, a):
    ctx.set_source_rgba(1, 1, 1, a); ctx.set_line_width(3)
    ctx.move_to(x - 7, y - 7); ctx.line_to(x + 7, y + 7); ctx.move_to(x + 7, y - 7); ctx.line_to(x - 7, y + 7); ctx.stroke()


def frame(t):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    ctx = cairo.Context(s)
    ctx.set_source_rgb(*BG); ctx.paint()

    # arena
    ctx.arc(CX, CY, R, 0, TAU); ctx.set_source_rgb(*FLOOR); ctx.fill()
    for rr in (90, 160, 230):
        ctx.arc(CX, CY, rr, 0, TAU); ctx.set_source_rgba(1, 1, 1, 0.04); ctx.set_line_width(1); ctx.stroke()
    ctx.arc(CX, CY, R, 0, TAU); ctx.set_source_rgb(*EDGE); ctx.set_line_width(4); ctx.stroke()

    # ---- phase 1: cones ----
    wave = wave_index(t) if t < WAVES_END else -1
    hit = False
    if wave >= 0:
        th = cone_angle(wave)
        local = (t - WAVE0) - wave * WAVE_LEN
        hit = local >= HOLD
        a_fill = (0.9 - 0.5 * ease((local - HOLD) / (WAVE_LEN - HOLD))) if hit else 0.08 + 0.30 * ease(local / HOLD)
        annulus(ctx, 48, R - 3, th + HALF, th - HALF + TAU)
        ctx.set_source_rgba(*RED, a_fill); ctx.fill()
        annulus(ctx, 48, R - 3, th - HALF, th + HALF)
        ctx.set_source_rgba(*GREEN, 0.22); ctx.fill_preserve()
        ctx.set_source_rgba(*GREEN, 0.95); ctx.set_line_width(2.5); ctx.stroke()
        if hit:
            q = ease((local - HOLD) / (WAVE_LEN - HOLD))
            ctx.new_path()
            ctx.arc(CX, CY, 60 + (R - 70) * q, th + HALF, th - HALF + TAU)
            ctx.set_source_rgba(1, 0.85, 0.85, 0.8 * (1 - q)); ctx.set_line_width(6); ctx.stroke()

    # ---- phase 2: Hard, teleport to the edge, melee or die ----
    col_hit = False
    if TP1 <= t < COL_END:
        col_hit = t >= COL_HIT
        if col_hit:
            q = ease((t - COL_HIT) / (COL_END - COL_HIT))
            a_fill = 0.95 - 0.45 * q
        else:
            a_fill = 0.08 + 0.36 * ease((t - TP1) / (COL_HIT - TP1))
        ctx.save()
        ctx.arc(CX, CY, R - 3, 0, TAU); ctx.clip()
        ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
        ctx.new_path(); ctx.arc(CX, CY, R - 3, 0, TAU); ctx.new_sub_path(); ctx.arc(BX, BY, SAFE_R, 0, TAU)
        ctx.set_source_rgba(*RED, a_fill); ctx.fill()
        ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
        ctx.new_path(); ctx.arc(BX, BY, SAFE_R, 0, TAU)
        ctx.set_source_rgba(*GREEN, 0.25); ctx.fill_preserve()
        ctx.set_source_rgba(*GREEN, 0.95); ctx.set_line_width(2.5); ctx.stroke()
        if col_hit:
            ctx.new_path(); ctx.arc(BX, BY, SAFE_R + 20 + 420 * q, 0, TAU)
            ctx.set_source_rgba(1, 0.85, 0.85, 0.8 * (1 - q)); ctx.set_line_width(7); ctx.stroke()
        ctx.restore()

    # the four cones cover one half of the room only
    if WAVE0 <= t < WAVES_END:
        ga = ease((t - WAVE0) / 0.4)
        a0, a1 = cone_angle(0) - HALF, cone_angle(NW - 1) + HALF
        ctx.set_dash([8, 6]); ctx.new_path(); ctx.arc(CX, CY, R + 12, a0, a1)
        ctx.set_source_rgba(*GREEN, 0.8 * ga); ctx.set_line_width(3); ctx.stroke(); ctx.set_dash([])
        mid = (a0 + a1) / 2
        text(ctx, 'les 4 cônes', CX + (R + 30) * math.cos(a1 + 0.12) , CY + (R + 30) * math.sin(a1 + 0.12), 14, GREEN,
             align='center', alpha=ga)

    # rotation arrows
    if 1.5 <= t < WAVES_END:
        al = 0.75 if t < 3.0 else 0.35
        base = -0.4
        curved_arrow(ctx, 100, base + math.pi * 0.55, base + math.pi * 0.95, al)
        curved_arrow(ctx, 100, base + math.pi * 1.55, base + math.pi * 1.95, al)

    # boss
    if t < 1.0:
        rr = 34 + 120 * ease(t / 1.0)
        ctx.arc(CX, CY, rr, 0, TAU); ctx.set_source_rgba(*BOSS, 0.6 * (1 - t)); ctx.set_line_width(3); ctx.stroke()
    if t < TP0:
        draw_boss(ctx, CX, CY, ease(t / 0.5))
    elif t < TP1:
        q = (t - TP0) / (TP1 - TP0)
        draw_boss(ctx, CX, CY, 1 - ease(q * 2))
        draw_boss(ctx, BX, BY, ease(q * 2 - 1))
        ctx.arc(BX, BY, 30 + 70 * (1 - q), 0, TAU); ctx.set_source_rgba(*BOSS, 0.7 * q); ctx.set_line_width(3); ctx.stroke()
    else:
        draw_boss(ctx, BX, BY, 1.0)

    # swords spinning clockwise during the cones
    if 1.0 <= t < WAVES_END + 0.3:
        sc = ease((t - 1.0) / 0.4) * (1 - ease((t - WAVES_END) / 0.3))
        spin = 2.6 * (t - 1.0)
        for k in range(3):
            draw_sword(ctx, spin + k * TAU / 3, 52, sc)

    # example mistake on the cones: stays put after wave 1
    t_hit2 = WAVE0 + WAVE_LEN + HOLD
    if t < t_hit2 + 1.6:
        gx, gy = CX + 190 * math.cos(THETA0 - 0.27), CY + 190 * math.sin(THETA0 - 0.27)
        fade = 1 - ease((t - t_hit2 - 1.0) / 0.6)
        ctx.arc(gx, gy, 12, 0, TAU); ctx.set_source_rgba(*GREY, 0.9 * fade); ctx.fill()
        text(ctx, 'D', gx, gy + 5, 13, BG, align='center', alpha=fade)
        if t >= t_hit2:
            cross(ctx, gx, gy, fade)
            text(ctx, 'resté sur place = touché', gx + 18, gy + 5, 15, INK, alpha=fade)

    # players
    for p in PLAYERS:
        x, y = player_pos(p, t)
        dead = p[5] is None and t >= COL_HIT
        col = GREY if dead else ROLES[p[0]]
        ctx.arc(x, y, 13, 0, TAU); ctx.set_source_rgb(*BG); ctx.fill()
        ctx.arc(x, y, 11, 0, TAU); ctx.set_source_rgb(*col); ctx.fill()
        text(ctx, p[0], x, y + 5, 13, BG, align='center')
        if dead:
            cross(ctx, x, y, 1)
            text(ctx, 'pas collé = one-shot', x + 18, y + 5, 15, INK)

    # header
    hard = t >= TP0
    text(ctx, 'Author : Riu - Unholy', W - 20, 22, 13, MUT, align='right')
    text(ctx, 'BERCEAU DE NIHILITY · BAKARMA · HARD', 28, 44, 15, MUT)
    if t < 1.5:
        msg, sub = 'Bakarma se téléporte au centre', ''
    elif t < 3.0:
        msg, sub = 'Regardez le sens des épées', '4 cônes collés, sur une moitié de salle, dans ce sens'
    elif t < WAVES_END:
        msg, sub = 'Tous dans le cône vert, vite', 'Chaque cône apparaît collé au précédent, dans le sens des épées'
    elif t < COL_END:
        msg, sub = 'Tous collés au boss', 'Hard : il se téléporte au bord, hors de sa zone = one-shot'
    else:
        msg, sub = 'Mécanique passée, on reprend', ''
    text(ctx, msg, 28, 84, 28, INK)
    if sub:
        text(ctx, sub, 28, 112, 15, MUT, weight=cairo.FONT_WEIGHT_NORMAL)
    if wave >= 0:
        text(ctx, f'cône {wave + 1}/4', W - 28, 84, 22, RED if hit else GREEN, align='right')
    elif hard and t < COL_END:
        text(ctx, 'HARD', W - 28, 84, 22, RED, align='right')

    # legend
    y = H - 46
    x = 28
    for role, lab in (('T', 'tank'), ('S', 'soins'), ('D', 'DPS')):
        ctx.arc(x + 9, y - 5, 9, 0, TAU); ctx.set_source_rgb(*ROLES[role]); ctx.fill()
        x += 24
        x += text(ctx, lab, x, y, 15, MUT, weight=cairo.FONT_WEIGHT_NORMAL) + 22
    ctx.rectangle(x, y - 13, 16, 16); ctx.set_source_rgba(*GREEN, 0.5); ctx.fill()
    x += 24
    x += text(ctx, 'zone sûre', x, y, 15, MUT, weight=cairo.FONT_WEIGHT_NORMAL) + 22
    ctx.rectangle(x, y - 13, 16, 16); ctx.set_source_rgba(*RED, 0.6); ctx.fill()
    x += 24
    text(ctx, 'dégâts', x, y, 15, MUT, weight=cairo.FONT_WEIGHT_NORMAL)
    text(ctx, "Schéma indicatif, d'après l'aperçu officiel de la saison 2 et l'expérience du groupe", 28, H - 18, 12,
         MUT, weight=cairo.FONT_WEIGHT_NORMAL, alpha=0.8)
    return s


n = int(DUR * FPS)
for i in range(n):
    frame(i / FPS).write_to_png(os.path.join(OUT, f'f{i:04d}.png'))
print('frames', n, 'dur', DUR)
