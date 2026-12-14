"""Shared drawing helpers for the AION 2 mechanic GIFs (same look as the Bakarma one)."""
import math, os, subprocess
import cairocffi as cairo

W, H = 640, 780
FPS = 20
CX, CY, R = 320, 420, 250
TAU = 2 * math.pi

BG = (0.071, 0.051, 0.086)
FLOOR = (0.118, 0.086, 0.149)
EDGE = (0.27, 0.21, 0.33)
INK = (0.94, 0.91, 0.95)
MUT = (0.66, 0.61, 0.68)
RED = (1.0, 0.30, 0.38)
GREEN = (0.37, 0.88, 0.56)
BOSS = (0.55, 0.36, 0.93)
GREY = (0.6, 0.6, 0.6)
ROLES = {'T': (0.48, 0.65, 1.0), 'S': (0.44, 0.86, 0.61), 'D': (1.0, 0.49, 0.60)}


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def lerp(a, b, q):
    return a + (b - a) * q


def path_pos(keys, t):
    """keys: list of (time, x, y); eased motion between keys, hold outside."""
    if t <= keys[0][0]:
        return keys[0][1], keys[0][2]
    for (t0, x0, y0), (t1, x1, y1) in zip(keys, keys[1:]):
        if t <= t1:
            q = ease((t - t0) / max(1e-6, t1 - t0))
            return lerp(x0, x1, q), lerp(y0, y1, q)
    return keys[-1][1], keys[-1][2]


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


def new_frame():
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    ctx = cairo.Context(s)
    ctx.set_source_rgb(*BG); ctx.paint()
    ctx.arc(CX, CY, R, 0, TAU); ctx.set_source_rgb(*FLOOR); ctx.fill()
    for rr in (90, 160, 230):
        ctx.arc(CX, CY, rr, 0, TAU); ctx.set_source_rgba(1, 1, 1, 0.04); ctx.set_line_width(1); ctx.stroke()
    ctx.arc(CX, CY, R, 0, TAU); ctx.set_source_rgb(*EDGE); ctx.set_line_width(4); ctx.stroke()
    return s, ctx


def boss(ctx, x, y, letter, a=1.0):
    if a <= 0.01:
        return
    ctx.arc(x, y, 38 * a, 0, TAU); ctx.set_source_rgba(*BOSS, 0.25 * a); ctx.fill()
    ctx.arc(x, y, 28 * a, 0, TAU); ctx.set_source_rgba(*BOSS, a); ctx.fill()
    if a > 0.5:
        text(ctx, letter, x, y + 8, 22, (1, 1, 1), align='center', alpha=a)


def player(ctx, x, y, role, dead=False):
    col = GREY if dead else ROLES[role]
    ctx.arc(x, y, 13, 0, TAU); ctx.set_source_rgb(*BG); ctx.fill()
    ctx.arc(x, y, 11, 0, TAU); ctx.set_source_rgb(*col); ctx.fill()
    text(ctx, role, x, y + 5, 13, BG, align='center')
    if dead:
        cross(ctx, x, y, 1)


def cross(ctx, x, y, a):
    ctx.set_source_rgba(1, 1, 1, a); ctx.set_line_width(3)
    ctx.move_to(x - 7, y - 7); ctx.line_to(x + 7, y + 7); ctx.move_to(x + 7, y - 7); ctx.line_to(x - 7, y + 7); ctx.stroke()


AUTHOR = 'Author : Riu - Unholy'


def header(ctx, top, msg, sub='', right='', right_color=GREEN):
    text(ctx, AUTHOR, W - 20, 22, 13, MUT, align='right')
    text(ctx, top, 28, 44, 15, MUT)
    text(ctx, msg, 28, 84, 28, INK)
    if sub:
        text(ctx, sub, 28, 112, 15, MUT, weight=cairo.FONT_WEIGHT_NORMAL)
    if right:
        text(ctx, right, W - 28, 84, 22, right_color, align='right')


def legend(ctx, items, note):
    """items: list of (kind, color, label); kind 'dot' or 'sq'."""
    y = H - 46
    x = 28
    for kind, col, lab in items:
        if kind == 'dot':
            ctx.arc(x + 9, y - 5, 9, 0, TAU); ctx.set_source_rgb(*col); ctx.fill()
        else:
            ctx.rectangle(x, y - 13, 16, 16); ctx.set_source_rgba(*col); ctx.fill()
        x += 24
        x += text(ctx, lab, x, y, 15, MUT, weight=cairo.FONT_WEIGHT_NORMAL) + 20
    text(ctx, note, 28, H - 18, 12, MUT, weight=cairo.FONT_WEIGHT_NORMAL, alpha=0.8)


ROLE_LEGEND = [('dot', ROLES['T'], 'tank'), ('dot', ROLES['S'], 'soins'), ('dot', ROLES['D'], 'DPS')]
NOTE = "Schéma indicatif, d'après l'aperçu officiel de la saison 2 et l'expérience du groupe"


def render(frame_fn, dur, out_gif, tmp):
    os.makedirs(tmp, exist_ok=True)
    for f in os.listdir(tmp):
        os.remove(os.path.join(tmp, f))
    n = int(dur * FPS)
    for i in range(n):
        frame_fn(i / FPS).write_to_png(os.path.join(tmp, f'f{i:04d}.png'))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(tmp, 'f%04d.png'),
                    '-vf', 'split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];'
                           '[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
                    '-loop', '0', out_gif], check=True)
    return n


# rectangular room (Valkan)
RX0, RY0, RX1, RY1 = 80, 150, 560, 700


def rounded_rect(ctx, x0, y0, x1, y1, r):
    ctx.new_path()
    ctx.arc(x1 - r, y0 + r, r, -math.pi / 2, 0)
    ctx.arc(x1 - r, y1 - r, r, 0, math.pi / 2)
    ctx.arc(x0 + r, y1 - r, r, math.pi / 2, math.pi)
    ctx.arc(x0 + r, y0 + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def new_rect_frame():
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    ctx = cairo.Context(s)
    ctx.set_source_rgb(*BG); ctx.paint()
    rounded_rect(ctx, RX0, RY0, RX1, RY1, 18); ctx.set_source_rgb(*FLOOR); ctx.fill()
    for gx in range(RX0 + 80, RX1, 80):
        ctx.move_to(gx, RY0 + 4); ctx.line_to(gx, RY1 - 4)
    for gy in range(RY0 + 80, RY1, 80):
        ctx.move_to(RX0 + 4, gy); ctx.line_to(RX1 - 4, gy)
    ctx.set_source_rgba(1, 1, 1, 0.035); ctx.set_line_width(1); ctx.stroke()
    rounded_rect(ctx, RX0, RY0, RX1, RY1, 18); ctx.set_source_rgb(*EDGE); ctx.set_line_width(4); ctx.stroke()
    return s, ctx
