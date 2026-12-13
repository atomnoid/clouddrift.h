"""Render original sample artwork for the local archive with NumPy and Pillow."""
from pathlib import Path

import numpy as np
from PIL import Image


OUTPUT = Path(__file__).resolve().parents[1] / 'public' / 'art'
OUTPUT.mkdir(parents=True, exist_ok=True)
WIDTH, HEIGHT = 1200, 760
Y, X = np.mgrid[:HEIGHT, :WIDTH].astype(np.float32)
X = (X - WIDTH / 2) / HEIGHT
Y = (HEIGHT / 2 - Y) / HEIGHT


def unit(x, y, z):
    length = np.maximum(np.sqrt(x*x + y*y + z*z), 0.00001)
    return x/length, y/length, z/length


def torus(x, y, z, angle, tilt, radius, tube):
    a = np.cos(angle)*x + np.sin(angle)*y
    b = -np.sin(angle)*x + np.cos(angle)*y
    c = np.cos(tilt)*b + np.sin(tilt)*z
    d = -np.sin(tilt)*b + np.cos(tilt)*z
    return np.sqrt((np.sqrt(a*a+c*c)-radius)**2+d*d)-tube


def render(filename, mode, base, accent):
    base, accent = np.array(base), np.array(accent)
    rng = np.random.default_rng(76 + mode)
    dx, dy, dz = unit(X * 1.14, Y * 1.14, np.full_like(X, -1.65))

    def scene(x, y, z):
        if mode == 0:
            core = np.sqrt(x*x+y*y+z*z)-.55 + .024*np.sin(x*14)*np.sin(y*13)*np.sin(z*12)
            ring = torus(x, y, z, .36, 1.04, .81, .073)
            ring = np.minimum(ring, torus(x, y, z, .36, 1.04, .95, .014))
            ring = np.minimum(ring, torus(x, y, z, -1.01, 1.15, .69, .019))
            return np.minimum(core, ring), core > ring
        if mode == 1:
            r = np.sqrt(x*x+z*z)
            a = np.arctan2(z,x)
            h = y + .24*np.sin(a*3) + .13*np.cos(r*9)
            sheet = np.maximum(np.abs(h)-.033, r-.87)
            sheet = np.maximum(sheet, .16-r)
            return sheet*.59, np.sin(r*56+a*3) > .46
        if mode == 2:
            a = np.arctan2(y,x)
            r = np.sqrt(x*x+y*y)
            twist = np.sqrt((r-.63-.12*np.sin(a*3))**2+(z-.26*np.cos(a*3))**2)-.125
            halo = torus(x,y,z,-.48,.47,.8,.018)
            return np.minimum(twist,halo)*.8, twist > halo
        a = np.cos(.4)*x + np.sin(.4)*y
        b = -np.sin(.4)*x + np.cos(.4)*y
        r = np.sqrt(a*a+b*b+z*z)
        shell = np.abs(r-.7-.055*np.sin(15*a)*np.cos(14*b))-.016
        cut = .27 - np.abs(a + .32*z)
        orbit = torus(x,y,z,-.31,.89,.91,.023)
        surface = np.maximum(shell,cut)
        return np.minimum(surface,orbit)*.55, surface > orbit

    t = np.full_like(X, 1.55)
    for _ in range(86):
        px, py, pz = dx*t, dy*t, 3+dz*t
        distance, metallic = scene(px,py,pz)
        t += np.where((distance > .0016) & (t < 4.6), np.maximum(distance, .002), 0)
    px, py, pz = dx*t, dy*t, 3+dz*t
    distance, metallic = scene(px,py,pz)
    hit = (distance < .006) & (t < 4.6)
    e = .002
    nx, ny, nz = unit(scene(px+e,py,pz)[0]-scene(px-e,py,pz)[0],
                      scene(px,py+e,pz)[0]-scene(px,py-e,pz)[0],
                      scene(px,py,pz+e)[0]-scene(px,py,pz-e)[0])
    facing = np.clip(-(nx*dx+ny*dy+nz*dz),0,1)
    rx, ry, rz = dx+2*facing*nx, dy+2*facing*ny, dz+2*facing*nz
    rim = (1-facing)**2.4
    cloud = .5+.5*np.sin(4.5*ry+2.4*rx + 1.1*np.sin(5*rz))
    stripe = np.exp(-((ry+.57*rx-.11)/.095)**2) * (.45+.55*np.clip(rz,0,1))
    second = np.exp(-((ry-.47*rx+.36)/.075)**2) * np.clip(-rx+.25,0,1)
    highlights = np.exp(-((ry-.73)/.14)**2-((rx+.22)/.43)**2)
    fine = .5+.5*np.cos(35*px+7*np.sin(8*py)+9*pz)
    rgb = base * (.16 + .59*cloud[...,None] + .20*fine[...,None])
    rgb += accent * (.72*rim[...,None] + .70*second[...,None])
    rgb += np.array([.7,.93,1.]) * (.98*stripe[...,None]+.9*highlights[...,None])
    rgb = np.where(metallic[...,None], rgb * (1.15 + .14*fine[...,None]), rgb)

    radial = np.exp(-((X+.06)**2*6+Y**2*8))
    back = np.array([.014,.027,.046]) + radial[...,None]*base*.22
    grid = ((np.abs(np.sin((X+.01)*79))<.024) | (np.abs(np.sin((Y+.004)*79))<.024))
    back += grid[...,None] * base * (.019+.045*radial[...,None])
    stars = rng.random(X.shape) > .9991
    back += stars[...,None] * accent * (.2+.45*radial[...,None])
    rgb = np.where(hit[...,None], rgb, back)
    rgb += rng.normal(0,.008,X.shape)[...,None]
    rgb = np.clip(rgb,0,1)**.9
    image = Image.fromarray(np.uint8(rgb*255))
    image.save(OUTPUT / filename, quality=84, method=6)


if __name__ == '__main__':
    render('orbital-glass.webp', 0, [.035,.60,.745], [.60,.99,.68])
    render('tidal-mesh.webp', 1, [.04,.31,.72], [.22,.95,1.])
    render('chroma-loop.webp', 2, [.54,.045,.66], [1.,.31,.67])
    render('ghost-frequency.webp', 3, [.16,.52,.28], [.81,1.,.39])
