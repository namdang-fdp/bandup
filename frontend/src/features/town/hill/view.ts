import * as THREE from 'three';
import { buildHill } from './shapes';
import {
    between,
    cropAt,
    eveningFrame,
    frameAt,
    groundAt,
    mix,
    PHONE,
    STOPS,
    TALL,
} from './path';
import { buildBody, HIP, SHOULDER } from '../engine/body';
import { createInk } from '../engine/ink';
import { createMaterials } from '../engine/materials';
import { MOODS } from '../engine/sky';

export type HillShot = {
    /** 0 at the foot of the hill, 1 at the top. */
    p: number;
    pointer: { x: number; y: number };
    /** Seconds since the last frame. */
    dt: number;
    evening?: boolean;
};

/** Lets the page answer before going on. */
const pause = () => new Promise((resolve) => setTimeout(resolve));

/** Runs a build a few milliseconds at a time, so the page keeps answering. */
async function unhurried<T>(build: Generator<void, T>) {
    for (let from = performance.now(); ;) {
        const step = build.next();
        if (step.done) return step.value;
        if (performance.now() - from < 8) continue;
        await pause();
        from = performance.now();
    }
}

/** The stair hill on a canvas. The page runs it live, `scripts/hill-stills.ts` takes the pictures with it. */
export async function createHill(
    canvas: HTMLCanvasElement,
    family: string,
    /** Off for phone pictures, where a cloud ends up behind the words. */
    clouds = true,
) {
    const hill = await unhurried(buildHill(family, clouds));
    await pause();
    const gl = new THREE.WebGLRenderer({ canvas, antialias: false });
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    const materials = createMaterials();
    const ink = createInk();
    const scene = new THREE.Scene();
    const sky = new THREE.Color();
    scene.background = sky;
    const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 120);

    const ambient = new THREE.AmbientLight();
    const sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, {
        left: -14,
        right: 14,
        top: 14,
        bottom: -14,
        far: 50,
    });
    scene.add(ambient, sun, sun.target);

    const ground = new THREE.Mesh(hill.inked, materials.toon);
    ground.castShadow = ground.receiveShadow = true;
    const ticks = new THREE.Mesh(hill.ticks, materials.flat);
    ticks.layers.set(1);
    scene.add(ground, new THREE.Mesh(hill.glow, materials.glow), ticks);
    const signs = hill.signs.map(({ geometry, map }) => {
        const material = new THREE.MeshToonMaterial({
            map,
            gradientMap: materials.ramp,
        });
        const sign = new THREE.Mesh(geometry, material);
        sign.receiveShadow = true;
        scene.add(sign);
        return material;
    });

    const parts = buildBody();
    const walker = new THREE.Group();
    const rig = new THREE.Group();
    const limb = (
        geometry: THREE.BufferGeometry,
        x: number,
        y: number,
    ): THREE.Mesh => {
        const mesh = new THREE.Mesh(geometry, materials.toon);
        mesh.position.set(x, y, 0);
        rig.add(mesh);
        return mesh;
    };
    limb(parts.torso, 0, 0);
    const head = limb(parts.head, 0, 0.84);
    const legs = [-1, 1].map((side) => limb(parts.leg, side * 0.095, HIP));
    const arms = [-1, 1].map((side) => limb(parts.arm, side * 0.19, SHOULDER));
    const shade = new THREE.Mesh(
        new THREE.CircleGeometry(0.27, 20),
        new THREE.MeshBasicMaterial({
            color: '#4a3a72',
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
        }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.layers.set(1);
    walker.add(rig);
    scene.add(walker, shade);

    const focus = new THREE.Vector3();
    let aspect = 1;
    let width = 0;
    let time = 0;
    let stride = 0;
    let face = 0.35;
    let walkerX: number | undefined;
    let lit = '';

    function look(shot: HillShot) {
        const frame = shot.evening
            ? eveningFrame(aspect)
            : frameAt(shot.p, aspect);
        focus.set(frame.x, frame.y, 0);
        const turn = frame.turn + shot.pointer.x * 0.04;
        const up = frame.up + shot.pointer.y * 0.02;
        camera.position.set(
            focus.x + Math.sin(turn) * Math.cos(up) * frame.far,
            focus.y + Math.sin(up) * frame.far,
            Math.cos(turn) * Math.cos(up) * frame.far,
        );
        camera.lookAt(focus);
        // The whole picture, and the part of it on screen. Only a phone shows less than the whole.
        const full = width <= PHONE && aspect < 0.9 ? TALL : aspect;
        const w = Math.min(full, aspect);
        const h = Math.min(1, full / aspect);
        camera.setViewOffset(
            full,
            1,
            frame.dx * full + (full - w) / 2,
            frame.dy + (1 - h) * cropAt(shot.p, width),
            w,
            h,
        );
    }

    function light(evening: boolean) {
        // Snapped: shadows are redrawn only when the view really moves on.
        const x = Math.round(focus.x * 4) / 4;
        const y = Math.round(focus.y * 4) / 4;
        const next = `${evening} ${x} ${y}`;
        if (next === lit) return;
        lit = next;
        const mood = MOODS[evening ? 'dusk' : 'morning'];
        sky.set(mood.sky);
        ambient.color.set(mood.ambient);
        // Lights here count in units of pi, like the alley's.
        ambient.intensity = mood.ambientPower * Math.PI;
        sun.color.set(mood.sun);
        sun.intensity = mood.sunPower * Math.PI;
        const [sx, sy, sz] = mood.sunAt;
        sun.position.set(x + sx, y + sy, sz);
        sun.target.position.set(x, y, 0);
        materials.follow(mood, 1);
        gl.shadowMap.needsUpdate = true;
    }

    function walk(p: number, dt: number) {
        const { from, to, k } = between(p);
        const x = mix(STOPS[from], STOPS[to], k);
        const y = groundAt(x);
        const moved = x - (walkerX ?? x);
        walkerX = x;
        const pace = Math.min(1, Math.abs(moved) / Math.max(dt, 0.001) / 1.5);
        stride += Math.min(Math.abs(moved), 0.12) * 5.2;
        // Side-on while climbing, towards the visitor at rest.
        const wish = pace > 0.05 ? (Math.sign(moved) * Math.PI) / 2 : 0.35;
        face += (wish - face) * (1 - Math.exp(-6 * dt));
        walker.position.set(x, y, 0.35);
        walker.rotation.y = face;
        shade.position.set(x, y + 0.03, 0.35);
        const swing = Math.sin(stride) * pace * 0.7;
        rig.position.y = Math.abs(Math.cos(stride)) * 0.05 * pace;
        rig.scale.y = 1 + Math.sin(time * 2.2) * 0.012 * (1 - pace);
        head.rotation.y = Math.sin(time * 0.5) * 0.25 * (1 - pace);
        [-1, 1].forEach((side, i) => {
            legs[i].rotation.x = -side * swing;
            arms[i].rotation.set(side * swing * 0.9, 0, side * 0.16);
        });
    }

    // One thing at a time while nobody can see it: compiled and uploaded in one frame, they would hold up the page.
    look({ p: 0, pointer: { x: 0, y: 0 }, dt: 0 });
    light(false);
    const things = scene.children.filter(
        (thing) => thing instanceof THREE.Mesh || thing instanceof THREE.Group,
    );
    for (const thing of things) thing.visible = false;
    // The small things go first and leave the ground only its own share.
    for (const thing of [sun, ...things.reverse()]) {
        await pause();
        thing.visible = true;
        gl.shadowMap.needsUpdate = true;
        ink.render(gl, scene, camera);
    }

    return {
        resize(w: number, h: number, dpr: number) {
            width = w;
            aspect = w / h;
            gl.setPixelRatio(dpr);
            gl.setSize(w, h, false);
        },
        draw(shot: HillShot) {
            const dt = Math.min(shot.dt, 0.05);
            time += dt;
            look(shot);
            light(!!shot.evening);
            walk(shot.p, dt);
            ink.render(gl, scene, camera);
        },
        dispose() {
            const { inked, glow, signs: boards } = hill;
            const shapes = [inked, glow, hill.ticks, ...Object.values(parts)];
            shapes.forEach((geometry) => geometry.dispose());
            boards.forEach(({ geometry, map }) => {
                geometry.dispose();
                map.dispose();
            });
            signs.forEach((material) => material.dispose());
            shade.geometry.dispose();
            shade.material.dispose();
            sun.shadow.dispose();
            materials.dispose();
            ink.dispose();
            gl.dispose();
        },
    };
}
