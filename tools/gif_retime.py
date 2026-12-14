"""Stretch every frame delay of a GIF by a factor, in place, without re-encoding.
Cumulative rounding keeps the total timing exact (GIF delays are in 1/100 s)."""
import sys

def walk(b):
    """Yield the byte offset of each Graphic Control Extension's delay field."""
    assert bytes(b[:6]) in (b'GIF89a', b'GIF87a'), 'not a GIF'
    i = 13
    if b[10] & 0x80:
        i += 3 * (2 ** ((b[10] & 7) + 1))
    while i < len(b):
        c = b[i]
        if c == 0x21:
            if b[i + 1] == 0xF9:
                yield i + 4
            j = i + 2
            while b[j] != 0:
                j += b[j] + 1
            i = j + 1
        elif c == 0x2C:
            fl = b[i + 9]
            i += 10
            if fl & 0x80:
                i += 3 * (2 ** ((fl & 7) + 1))
            i += 1
            while b[i] != 0:
                i += b[i] + 1
            i += 1
        elif c == 0x3B:
            return
        else:
            raise ValueError(f'unexpected block 0x{c:02x} at {i}')

def delays(b):
    return [b[o] | (b[o + 1] << 8) for o in walk(b)]

def retime(path, factor):
    b = bytearray(open(path, 'rb').read())
    old_t = new_prev = 0
    for o in list(walk(b)):
        d = b[o] | (b[o + 1] << 8)
        old_t += d
        new_end = round(old_t * factor)
        nd = max(2, new_end - new_prev)
        new_prev += nd
        b[o], b[o + 1] = nd & 0xFF, nd >> 8
    open(path, 'wb').write(b)

if __name__ == '__main__':
    factor = float(sys.argv[1])
    for p in sys.argv[2:]:
        before = delays(bytearray(open(p, 'rb').read()))
        retime(p, factor)
        after = delays(bytearray(open(p, 'rb').read()))
        print(f'{p}: {len(before)} frames, {sum(before)/100:.2f}s -> {sum(after)/100:.2f}s, delays {sorted(set(before))} -> {sorted(set(after))}')
