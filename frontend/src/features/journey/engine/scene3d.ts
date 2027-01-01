/** The one canvas of the map: pictures on flat planes, with rain, clouds and lights. */
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Color,
    LineBasicMaterial,
    LineSegments,
    Mesh,
    MeshBasicMaterial,
    OrthographicCamera,
    PlaneGeometry,
    Points,
    PointsMaterial,
    Scene,
    SRGBColorSpace,
    Texture,
    TextureLoader,
    WebGLRenderer,
} from 'three';
import { BU_CANVAS, BU_TALL, paintBu } from './bu';
import { WORLD, type View } from './camera';
import { type StageActor, type StageBu, type StageScene } from './stage';
import type { World } from '../worlds/world';

const islandUrl = (picture: string, small: boolean) =>
    `/journey/${picture}${small ? '-s' : ''}.webp`;

const DIM = new Color('#3d2c63');
const WHITE = new Color('#ffffff');
const RAIN_DROPS = 260;

/** A soft round spot, for lamps, clouds and shadows. */
function blob(colour: string) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(1, colour.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
}

export function createScene3d(canvas: HTMLCanvasElement, calm: boolean) {
    const renderer = new WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new Scene();
    // World y grows downwards, so everything is placed at minus y.
    const camera = new OrthographicCamera(0, 1, 0, -1, -10, 10);
    const plane = new PlaneGeometry(1, 1);
    const loader = new TextureLoader();
    const textures = new Map<string, Texture>();
    const light = blob('rgba(255, 206, 120, 0.95)');
    const cloud = blob('rgba(196, 160, 240, 0.34)');
    const shade = blob('rgba(24, 8, 40, 0.55)');

    const buCanvas = document.createElement('canvas');
    buCanvas.width = BU_CANVAS.w;
    buCanvas.height = BU_CANVAS.h;
    const buContext = buCanvas.getContext('2d')!;
    const buTexture = new CanvasTexture(buCanvas);
    buTexture.colorSpace = SRGBColorSpace;

    function texture(url: string) {
        let found = textures.get(url);
        if (!found) {
            found = loader.load(url);
            found.colorSpace = SRGBColorSpace;
            textures.set(url, found);
        }
        return found;
    }

    function quad(
        map: Texture,
        order: number,
        options: Partial<{ additive: boolean; opacity: number }> = {},
    ) {
        const material = new MeshBasicMaterial({
            map,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            opacity: options.opacity ?? 1,
            ...(options.additive && { blending: AdditiveBlending }),
        });
        const mesh = new Mesh(plane, material);
        mesh.renderOrder = order;
        scene.add(mesh);
        return mesh;
    }

    type Quad = ReturnType<typeof quad>;
    const place = (m: Quad, x: number, y: number, w: number, h: number) => {
        m.position.set(x, -y, 0);
        m.scale.set(w, h, 1);
    };
    /** A picture is not shown before it has arrived: a plane without one is white. */
    const arrived = (m: Quad) =>
        !!(m.material.map!.image as { width?: number })?.width;

    const bu = quad(buTexture, 30);
    const buShade = quad(shade, 29);

    const drops = new Float32Array(RAIN_DROPS * 6);
    const rainGeometry = new BufferGeometry();
    rainGeometry.setAttribute('position', new BufferAttribute(drops, 3));
    const rain = new LineSegments(
        rainGeometry,
        new LineBasicMaterial({
            color: 0xcfc2ff,
            transparent: true,
            opacity: 0.34,
            depthTest: false,
        }),
    );
    rain.renderOrder = 50;
    rain.frustumCulled = false;
    scene.add(rain);
    const seeds = Array.from({ length: RAIN_DROPS }, () => [
        Math.random(),
        Math.random(),
        0.7 + Math.random() * 0.6,
    ]);

    /** What belongs to the scene now shown; replaced with the next one. */
    let parts: {
        kind: StageScene['kind'];
        key: string;
        meshes: (Quad | Points)[];
        update: (now: number, view: View, scene: StageScene) => void;
    } | null = null;

    function clear() {
        for (const mesh of parts?.meshes ?? []) {
            scene.remove(mesh);
            (mesh.material as MeshBasicMaterial).dispose();
            if (mesh instanceof Points) mesh.geometry.dispose();
        }
        parts = null;
    }

    /** Frees the pictures that the next scene does not use. */
    function forget(keep: string[]) {
        for (const [url, map] of textures)
            if (!keep.includes(url)) {
                map.dispose();
                textures.delete(url);
            }
    }

    function level(spec: Extract<StageScene, { kind: 'level' }>) {
        const background = quad(texture(spec.background), 0);
        place(background, WORLD.w / 2, WORLD.h / 2, WORLD.w, WORLD.h);
        type Player = {
            body: Quad;
            shadow: Quad;
            glow: Quad;
            hop: number;
            shake: number;
            hopAt: number;
            shakeAt: number;
            lit: number;
        };
        const players = new Map<string, Player>();
        const meshes: Quad[] = [background];
        const add = (actor: StageActor) => {
            const player = {
                body: quad(texture(actor.image), 20),
                shadow: quad(shade, 10),
                glow: quad(light, 12, { additive: true, opacity: 0 }),
                hop: actor.hop ?? 0,
                shake: actor.shake ?? 0,
                hopAt: -10,
                shakeAt: -10,
                lit: actor.dim ? 0 : 1,
            };
            meshes.push(player.body, player.shadow, player.glow);
            players.set(actor.key, player);
            return player;
        };
        return {
            meshes: meshes as (Quad | Points)[],
            update(now: number, _view: View, shown: StageScene) {
                if (shown.kind !== 'level') return;
                background.visible = arrived(background);
                const wasDim = shown.actors.some((a) => a.dim);
                shown.actors.forEach((actor, i) => {
                    const p = players.get(actor.key) ?? add(actor);
                    const map = texture(actor.image);
                    if (p.body.material.map !== map) p.body.material.map = map;
                    if ((actor.hop ?? 0) > p.hop) p.hopAt = now;
                    if ((actor.shake ?? 0) > p.shake) p.shakeAt = now;
                    p.hop = actor.hop ?? 0;
                    p.shake = actor.shake ?? 0;
                    p.lit += ((actor.dim ? 0 : 1) - p.lit) * 0.08;
                    p.body.material.color.copy(DIM).lerp(WHITE, p.lit);
                    const image = map.image as
                        { width: number; height: number } | undefined;
                    p.body.visible = !!image?.width;
                    if (!image?.width) return;
                    const width = (actor.height * image.width) / image.height;
                    const jump = now - p.hopAt;
                    const lift =
                        !calm && jump < 0.45
                            ? Math.sin((jump / 0.45) * Math.PI) * 28
                            : 0;
                    const no = now - p.shakeAt;
                    const sway =
                        !calm && no < 0.5
                            ? Math.sin(no * 38) * 14 * (1 - no / 0.5)
                            : 0;
                    const breath = calm
                        ? 1
                        : 1 + Math.sin(now * 2 + i * 2) * 0.008;
                    const tall = actor.height * breath;
                    place(
                        p.body,
                        actor.x + sway,
                        actor.y - tall / 2 - lift,
                        width,
                        tall,
                    );
                    place(p.shadow, actor.x, actor.y - 6, width * 1.1, 46);
                    // A lamp on whoever was lit in a scene that began in the dark.
                    p.glow.material.opacity =
                        wasDim || p.lit < 0.98 ? p.lit * 0.5 : 0;
                    place(
                        p.glow,
                        actor.x,
                        actor.y - tall / 2,
                        width * 2.4,
                        tall * 1.25,
                    );
                });
            },
        };
    }

    function island(
        { picture, houses = [], lamps = [], eyes = [] }: World['island'],
        small: boolean,
    ) {
        const meshes: (Quad | Points)[] = [];
        const keep = <T extends Quad | Points>(m: T) => {
            meshes.push(m);
            return m;
        };
        // Stars far away, drawn as points.
        const stars = new BufferGeometry();
        stars.setAttribute(
            'position',
            new BufferAttribute(
                new Float32Array(
                    Array.from({ length: 160 }, (_, i) => [
                        ((i * 547) % 2600) - 500,
                        -(((i * 233) % 620) - 300),
                        0,
                    ]).flat(),
                ),
                3,
            ),
        );
        const sky = keep(
            new Points(
                stars,
                new PointsMaterial({
                    color: 0xfff2c4,
                    size: 2.4,
                    sizeAttenuation: false,
                    transparent: true,
                    opacity: 0.8,
                    depthTest: false,
                }),
            ),
        );
        sky.renderOrder = 0;
        sky.frustumCulled = false;
        scene.add(sky);

        // Clouds behind and before, which drift and move apart as the camera does.
        const clouds = [
            [200, 140, 620, 150, 0.45, 9, 1],
            [1100, 40, 760, 170, 0.6, 6, 1],
            [760, 620, 900, 200, 0.3, 12, 1],
            [300, 930, 800, 190, -0.12, 16, 40],
            [1350, 900, 700, 170, -0.2, 11, 40],
            [80, 480, 460, 120, -0.1, 14, 40],
        ].map(([x, y, w, h, depth, speed, order]) => ({
            mesh: keep(quad(cloud, order)),
            x,
            y,
            w,
            h,
            depth,
            speed,
        }));

        const ground = keep(quad(texture(islandUrl(picture, small)), 5));
        place(ground, WORLD.w / 2, WORLD.h / 2, WORLD.w, WORLD.h);

        const flames = lamps.map(([x, y]) => {
            const mesh = keep(quad(light, 7, { additive: true, opacity: 0.6 }));
            return { mesh, x, y };
        });
        const windows = houses.map(([x, y]) => {
            const mesh = keep(quad(light, 8, { additive: true, opacity: 0 }));
            place(mesh, x, y, 74, 74);
            return mesh;
        });
        // Lids over eyes that blink now and then.
        const lid = blob('rgba(150, 70, 52, 1)');
        const lids = eyes.map(([x, y]) => {
            const mesh = keep(quad(lid, 9));
            place(mesh, x, y, 46, 30);
            mesh.visible = false;
            return mesh;
        });

        return {
            meshes,
            update(now: number, view: View, shown: StageScene) {
                if (shown.kind !== 'island') return;
                ground.visible = arrived(ground);
                const centre = view.x + view.w / 2 - WORLD.w / 2;
                for (const c of clouds) {
                    const drift = calm ? 0 : (now * c.speed) % 2400;
                    const x = ((c.x + drift + 600) % 2800) - 600;
                    place(c.mesh, x + centre * c.depth, c.y, c.w, c.h);
                }
                sky.position.x = centre * 0.8;
                flames.forEach(({ mesh, x, y }, i) => {
                    const flicker = calm
                        ? 0
                        : Math.sin(now * 7 + i * 2) * 0.08 +
                          Math.sin(now * 17 + i) * 0.05;
                    mesh.material.opacity = 0.55 + flicker;
                    place(mesh, x, y, 96, 96);
                });
                windows.forEach((mesh, i) => {
                    const on = i < shown.lit ? 0.85 : 0;
                    mesh.material.opacity +=
                        (on - mesh.material.opacity) * 0.04;
                });
                const blink =
                    !calm &&
                    (now % 6.5 < 0.14 || (now % 17 > 16.6 && now % 17 < 16.72));
                for (const eye of lids) eye.visible = blink;
            },
        };
    }

    let size = { w: 0, h: 0 };

    return {
        resize(w: number, h: number, ratio: number) {
            size = { w, h };
            renderer.setPixelRatio(ratio);
            renderer.setSize(w, h, false);
        },
        draw(shown: StageScene, view: View, who: StageBu | null, now: number) {
            const key =
                shown.kind === 'island'
                    ? `island:${shown.island.picture}`
                    : `level:${shown.background}`;
            if (parts?.key !== key) {
                clear();
                const small = size.w < 700;
                forget(
                    shown.kind === 'island'
                        ? [islandUrl(shown.island.picture, small)]
                        : [
                              shown.background,
                              ...shown.actors.map((a) => a.image),
                          ],
                );
                const built =
                    shown.kind === 'island'
                        ? island(shown.island, small)
                        : level(shown);
                parts = { kind: shown.kind, key, ...built };
            }
            parts.update(now, view, shown);

            camera.left = view.x;
            camera.right = view.x + view.w;
            camera.top = -view.y;
            camera.bottom = -(view.y + view.h);
            camera.updateProjectionMatrix();

            bu.visible = buShade.visible = !!who;
            if (who) {
                paintBu(buContext, who.pose);
                buTexture.needsUpdate = true;
                const scale = who.height / BU_TALL;
                const w = BU_CANVAS.w * scale;
                const h = BU_CANVAS.h * scale;
                place(
                    bu,
                    who.x,
                    who.y + (BU_CANVAS.h - BU_CANVAS.footY) * scale - h / 2,
                    w,
                    h,
                );
                place(buShade, who.x, who.y - 2, 230 * scale, 50 * scale);
            }

            rain.visible = shown.kind === 'level' && shown.rain;
            if (rain.visible) {
                seeds.forEach(([sx, sy, speed], i) => {
                    const fall = calm ? sy : (sy + now * speed * 1.1) % 1;
                    const x =
                        view.x + ((sx * 1.2 - fall * 0.12 + 1) % 1) * view.w;
                    const y = view.y + fall * view.h;
                    drops.set(
                        [x, -y, 0, x - 5 * speed, -(y + 34 * speed), 0],
                        i * 6,
                    );
                });
                rainGeometry.attributes.position.needsUpdate = true;
            }
            renderer.render(scene, camera);
        },
        dispose() {
            clear();
            forget([]);
            for (const map of [light, cloud, shade, buTexture]) map.dispose();
            for (const mesh of [bu, buShade]) mesh.material.dispose();
            plane.dispose();
            rainGeometry.dispose();
            rain.material.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
        },
    };
}

export type Scene3d = ReturnType<typeof createScene3d>;
