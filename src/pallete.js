// By Inigo Quilez (https://iquilezles.org/articles/palettes/)

import { cos, Fn, mul } from "three/tsl"

export const palette = Fn(([ t, a, b, c, d]) =>
{
    return a.add(b.mul(cos(mul(6.283185, c.mul(t).add(d)))))
}, { t: 'float', a: 'vec3', b: 'vec3', c: 'vec3', d: 'vec3', return: 'vec3' })