import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    Color,
    PlaneGeometry,
    ShaderMaterial,
    type LineSegments,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '@/features/town/engine/random';
import type { StreetState } from '../engine/state';

type Props = { street: StreetState };

/** The clock of the rain: it stops when the chapter says so. */
function useRainClock(street: StreetState) {
    const at = useRef({ time: 0, clock: 0 });
    return () => {
        const { walk, sky } = street.run;
        const { time, clock } = at.current;
        at.current = {
            time: sky?.still ? time : time + walk.clock - clock,
            clock: walk.clock,
        };
        return at.current.time;
    };
}

const DROPS = { many: 1700, few: 260 };
/** The box of rain that goes along with you: metres across, high and deep. */
const BOX = [26, 11, 24] as const;

/**
 * Never under a roof. While you look into a room from above,
 * no drop is drawn in front of what is inside either.
 */
function Rain({ street }: Props) {
    const lines = useRef<LineSegments>(null);
    const { calm, map } = street;
    const time = useRainClock(street);
    const [geometry] = useState(() => {
        const random = createRandom(9);
        const count = calm ? DROPS.few : DROPS.many;
        const at = new Float32Array(count * 6);
        const end = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
            const drop = BOX.map((size) => random() * size);
            at.set([...drop, ...drop], i * 6);
            end[i * 2 + 1] = 1;
        }
        const rain = new BufferGeometry();
        rain.setAttribute('position', new BufferAttribute(at, 3));
        rain.setAttribute('end', new BufferAttribute(end, 1));
        return rain;
    });
    const [material] = useState(
        () =>
            new ShaderMaterial({
                transparent: true,
                depthWrite: false,
                uniforms: {
                    time: { value: 0 },
                    you: { value: [0, 0] },
                    speed: { value: calm ? 5 : 13 },
                    open: { value: 0 },
                    low: { value: [0, 0, 0] },
                    high: { value: [0, 0, 0] },
                },
                vertexShader: `
                    attribute float end;
                    uniform float time, speed;
                    uniform vec2 you;
                    varying float vEnd;
                    varying vec3 vAt;
                    const vec3 box = vec3(${BOX.map((n) => n.toFixed(1)).join()});
                    bool under(vec4 r, vec3 p) {
                        return p.x > r.x && p.x < r.y && p.z > r.z && p.z < r.w;
                    }
                    void main() {
                        vec3 p = position;
                        p.y = mod(p.y - time * speed, box.y);
                        p.xz = mod(p.xz - you, box.xz) + you - box.xz * vec2(.5, .62);
                        bool dry = ${
                            map.roofs
                                .map(
                                    (r) =>
                                        `under(vec4(${r.map((n) => n.toFixed(2)).join()}), p)`,
                                )
                                .join(' || ') || 'false'
                        };
                        p.y += end * .6;
                        p.x -= end * .05;
                        vEnd = end;
                        vAt = p;
                        gl_Position = dry ? vec4(2., 2., 2., 1.)
                            : projectionMatrix * viewMatrix * vec4(p, 1.);
                    }`,
                fragmentShader: `
                    varying float vEnd;
                    varying vec3 vAt;
                    uniform float open;
                    uniform vec3 low, high;
                    /** Behind this drop you see the floor, the back wall or the west wall of the room. */
                    bool inside() {
                        vec3 way = vAt - cameraPosition;
                        vec3 a = (low - cameraPosition) / way, b = (high - cameraPosition) / way;
                        vec3 near = min(a, b), far = max(a, b);
                        float enter = max(max(near.x, near.y), near.z);
                        float leave = min(min(far.x, far.y), far.z);
                        // The walls to the east and south are down: past them it is outside again.
                        bool out_ = leave == far.x && way.x > 0.;
                        return enter < leave && leave > 1. && !out_;
                    }
                    void main() {
                        if (open > .5 && inside()) discard;
                        gl_FragColor = vec4(.8, .85, 1., .62 * (1. - vEnd));
                    }`,
            }),
    );
    useFrame(() => {
        const rain = lines.current?.material as ShaderMaterial | undefined;
        if (!rain) return;
        const { walk } = street.run;
        const { room } = street;
        rain.uniforms.time.value = time();
        rain.uniforms.open.value = Number(!!room);
        if (room) {
            const [x0, x1, z0, z1] = room.area;
            rain.uniforms.low.value = [x0, 0, z0];
            rain.uniforms.high.value = [x1, room.h, z1];
        }
        rain.uniforms.you.value = [walk.you.x, walk.you.z];
    });
    return (
        <lineSegments
            ref={lines}
            geometry={geometry}
            material={material}
            layers={1}
            frustumCulled={false}
        />
    );
}

const flat = (geometry: BufferGeometry, x: number, z: number, y: number) =>
    geometry.rotateX(-Math.PI / 2).translate(x, y, z);
const paint = (geometry: BufferGeometry, color: string, power: number) => {
    const { count } = geometry.getAttribute('position');
    const { r, g, b } = new Color(color);
    const all = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) all.set([r, g, b, power], i * 4);
    geometry.setAttribute('lamp', new BufferAttribute(all, 4));
    return geometry;
};

const VERTEX = `
    attribute vec4 lamp;
    varying vec4 vLamp;
    varying vec2 vUv, vAt;
    void main() {
        vLamp = lamp;
        vUv = uv;
        vAt = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`;
const RINGS = `
    uniform float time, calm;
    varying vec4 vLamp;
    varying vec2 vUv, vAt;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // One drop falls in every square, again and again, never in the same place.
    float ring(vec2 at, float size, float often) {
        vec2 cell = floor(at / size);
        float n = hash(cell);
        float t = time * often + n * 7.;
        vec2 middle = .3 + .4 * vec2(hash(cell + floor(t)), hash(cell - floor(t)));
        float r = fract(t) * .3;
        float away = abs(length(fract(at / size) - middle) - r);
        return (1. - calm) * step(away, .022) * step(fract(t), .75);
    }`;

/** Lamps in the water: long lights towards you, water in the hollows, and rings where drops fall. */
function Wet({ street }: Props) {
    const { lamps, shines, puddles } = street.map;
    const time = useRainClock(street);
    const [light] = useState(() =>
        mergeGeometries([
            // Those by the rail shine on the canal.
            ...lamps.map(({ x, z, pole }) =>
                paint(
                    flat(
                        new PlaneGeometry(0.62, 2.6),
                        x,
                        z + (pole && z > 0 ? 2.1 : 1.55),
                        pole && z > 0 ? -0.55 : 0.034,
                    ),
                    '#ffcf7a',
                    0.62,
                ),
            ),
            ...shines.map(({ x, z, w, color }) =>
                paint(
                    flat(new PlaneGeometry(w, 2.3), x, z + 1.3, 0.034),
                    color,
                    0.4,
                ),
            ),
        ]),
    );
    const [water] = useState(() =>
        mergeGeometries(
            puddles.map(([x, z, r]) => {
                const near = Math.min(
                    ...[...lamps, ...shines].map((lamp) =>
                        Math.hypot(lamp.x - x, (lamp.z - z) * 0.6),
                    ),
                );
                return paint(
                    flat(new PlaneGeometry(r * 2.3, r * 2.3), x, z, 0.03),
                    '#ffcf7a',
                    Math.max(0, 1 - near / 4),
                );
            }),
        ),
    );
    const [materials] = useState(() => {
        const uniforms = {
            time: { value: 0 },
            calm: { value: street.calm ? 1 : 0 },
            power: { value: 1 },
        };
        return {
            uniforms,
            light: new ShaderMaterial({
                transparent: true,
                depthWrite: false,
                blending: AdditiveBlending,
                uniforms,
                vertexShader: VERTEX,
                fragmentShader: `${RINGS}
                    uniform float power;
                    void main() {
                        float t = time * (1. - calm);
                        float wave = sin(vAt.y * 13. + t * 2.6) * .14 + sin(vAt.y * 29. - t * 3.4) * .1;
                        float side = abs(vUv.x - .5 + wave * .5) * 2.;
                        float shape = step(side, .3 + .42 * vUv.y);
                        float gaps = step(.2, fract(vAt.y * 2.3 + sin(vAt.x * 5.) * .2));
                        gl_FragColor = vec4(vLamp.rgb * vLamp.a * shape * gaps * vUv.y * power, 1.);
                    }`,
            }),
            water: new ShaderMaterial({
                transparent: true,
                depthWrite: false,
                uniforms,
                vertexShader: VERTEX,
                fragmentShader: `${RINGS}
                    uniform float power;
                    void main() {
                        vec2 p = (vUv - .5) * 2.3;
                        float a = atan(p.y, p.x);
                        float edge = .93 + .1 * sin(a * 3. + vAt.x) + .05 * sin(a * 5. - vAt.y);
                        float r = length(p);
                        if (r > edge) discard;
                        float t = time * (1. - calm);
                        float wave = sin(vAt.y * 15. + t * 2.2) * .13;
                        vec3 color = mix(vec3(.075, .08, .24), vec3(.16, .17, .42), step(.05, p.y + wave * .6));
                        float streak = step(abs(p.x + wave), .22) * step(.25, fract(vAt.y * 3.));
                        color = mix(color, vLamp.rgb, streak * vLamp.a * power * .8);
                        color = mix(color, vec3(.5, .55, .85), step(edge - .07, r) * .6);
                        color += ring(vAt, .55, .9) * .3;
                        gl_FragColor = vec4(color, .92);
                    }`,
            }),
        };
    });
    // Plane geometry lies in x and y; the lights fade away from the lamp.
    useFrame(() => {
        const { sky } = street.run;
        /* eslint-disable react-hooks/immutability -- uniforms, written every frame */
        materials.uniforms.time.value = time();
        // No lamp, no light in the water
        materials.uniforms.power.value =
            (sky?.mood ?? street.map.mood)?.lamp ?? 1;
        /* eslint-enable react-hooks/immutability */
    });
    return (
        <>
            <mesh geometry={water} material={materials.water} layers={1} />
            <mesh geometry={light} material={materials.light} layers={1} />
        </>
    );
}

export function Weather({ street }: Props) {
    return useMemo(
        () => (
            <>
                {!street.map.dry && <Rain street={street} />}
                <Wet street={street} />
            </>
        ),
        [street],
    );
}
