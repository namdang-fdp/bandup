import Image from 'next/image';
import { useId, type ReactNode } from 'react';
import { useOwnPictures } from '../hooks/use-own-pictures';
import { collection } from '../scene-collection';
import { drawings, type Drawing, type Scene } from '../stores/room-preferences';

/*
 * The drawings need no file. Every one is dark and quiet where the clock stands, and keeps what
 * there is to see near the bottom.
 */

/** The same spots every time, spread without a pattern the eye finds. */
const spots = (count: number, width: number, height: number) =>
    Array.from({ length: count }, (_, i) => ({
        x: ((i * 0.7549 + 0.3) % 1) * width,
        y: ((i * 0.5698 + 0.1) % 1) * height,
        size: 0.8 + ((i * 7) % 5) / 3,
    }));

const Sky = ({ id, stops }: { id: string; stops: [number, string][] }) => (
    <>
        <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                {stops.map(([offset, color]) => (
                    <stop key={offset} offset={offset} stopColor={color} />
                ))}
            </linearGradient>
        </defs>
        <rect width="1600" height="900" fill={`url(#${id})`} />
    </>
);

/** One step of a rice terrace: the water holds the light of the sky. */
const Step = ({ d, water }: { d: string; water: string }) => (
    <>
        <path d={d} fill={water} />
        <path d={d} fill="#2b1534" transform="translate(0 13)" />
    </>
);

const House = ({
    x,
    top,
    width,
    fill,
    lit = [],
    tank,
}: {
    x: number;
    top: number;
    width: number;
    fill: string;
    /** Windows with a light on, as [column, row]. */
    lit?: [number, number][];
    tank?: boolean;
}) => (
    <g>
        <rect x={x} y={top} width={width} height={900 - top} fill={fill} />
        <rect x={x - 5} y={top} width={width + 10} height="9" fill={fill} />
        {tank && (
            <g fill={fill}>
                <rect
                    x={x + width / 2 - 24}
                    y={top - 44}
                    width="48"
                    height="28"
                    rx="12"
                />
                <path
                    d={`M${x + width / 2 - 17} ${top}v-18M${x + width / 2 + 17} ${top}v-18`}
                    stroke={fill}
                    strokeWidth="5"
                />
            </g>
        )}
        {lit.map(([column, row]) => (
            <rect
                key={`${column}-${row}`}
                x={x + 18 + column * 38}
                y={top + 34 + row * 58}
                width="22"
                height="32"
                rx="3"
                fill="#ffcf7a"
            />
        ))}
    </g>
);

/** A banana leaf that hangs over from its stem at 0, 0. */
const Leaf = ({
    at,
    fill,
    vein,
}: {
    at: string;
    fill: string;
    vein: string;
}) => (
    <g transform={at}>
        <path
            d="M0 0C70 -92 230 -150 420 -96 372 -84 366 -70 340 -62 322 -40 300 -40 274 -26 250 0 220 -6 196 10 150 34 70 34 0 0z"
            fill={fill}
        />
        <path
            d="M0 0C110 -52 240 -92 404 -94"
            fill="none"
            stroke={vein}
            strokeWidth="6"
            strokeLinecap="round"
        />
    </g>
);

const pictures: Record<Exclude<Drawing, 'none'>, (id: string) => ReactNode> = {
    // Terraces after sunset, with the lamp on in a stilt house.
    dusk: (id) => (
        <>
            <Sky
                id={id}
                stops={[
                    [0, '#2a1a40'],
                    [0.4, '#4f2a5c'],
                    [0.62, '#8d416f'],
                    [0.74, '#d96f72'],
                    [0.8, '#f5a878'],
                ]}
            />
            <g fill="#f3a083" opacity="0.35">
                <rect x="140" y="604" width="330" height="12" rx="6" />
                <rect x="250" y="628" width="190" height="9" rx="4" />
                <rect x="1080" y="588" width="380" height="12" rx="6" />
                <rect x="1190" y="614" width="170" height="9" rx="4" />
            </g>
            <path
                d="M0 688L150 612 262 650 420 560 560 640 700 596 850 662 1010 582 1130 640 1290 556 1430 634 1600 584V900H0z"
                fill="#9a4a72"
            />
            <path
                d="M0 742C160 690 300 690 460 722S800 700 980 716 1360 670 1600 718V900H0z"
                fill="#5c2c58"
            />
            <Step
                d="M0 792C180 752 420 748 640 776S1040 800 1240 768 1500 752 1600 764V900H0z"
                water="#e58a78"
            />
            <Step
                d="M0 828C240 792 460 800 700 818S1120 838 1330 806 1520 796 1600 802V900H0z"
                water="#c86a78"
            />
            <Step
                d="M0 866C260 834 520 842 800 856S1240 872 1600 838V900H0z"
                water="#a2527a"
            />
            <g fill="#22102b">
                <path d="M1216 744l74-46 74 46-12 5v37h-124v-37z" />
                <path d="M1238 780v32h7v-32zM1286 780v34h7v-34zM1335 780v32h7v-32z" />
            </g>
            <rect
                x="1276"
                y="750"
                width="26"
                height="24"
                rx="3"
                fill="#ffd27d"
            />
            <g fill="#22102b">
                <path d="M286 800c-8-52-6-84 4-120 10 36 12 68 4 120z" />
                <path d="M326 804c-7-40-6-64 3-92 9 28 10 52 4 92z" />
            </g>
        </>
    ),
    // Narrow city houses. Somebody else is still up, too.
    night: (id) => (
        <>
            <Sky
                id={id}
                stops={[
                    [0, '#14112e'],
                    [0.55, '#262154'],
                    [1, '#4b3f86'],
                ]}
            />
            <g fill="#f5ecd0">
                {spots(70, 1600, 560).map(({ x, y, size }) => (
                    <circle
                        key={x}
                        cx={x}
                        cy={y}
                        r={size}
                        opacity={0.3 + size / 5}
                    />
                ))}
            </g>
            <House x={20} top={700} width={120} fill="#2f2963" />
            <House x={230} top={660} width={100} fill="#2f2963" tank />
            <House x={470} top={720} width={140} fill="#2f2963" />
            <House x={700} top={690} width={96} fill="#2f2963" />
            <House x={905} top={716} width={130} fill="#2f2963" tank />
            <House x={1130} top={676} width={104} fill="#2f2963" />
            <House x={1370} top={640} width={110} fill="#2f2963" tank />
            <House
                x={-10}
                top={760}
                width={118}
                fill="#1b173c"
                lit={[[1, 0]]}
                tank
            />
            <House
                x={118}
                top={712}
                width={98}
                fill="#1f1a44"
                lit={[
                    [0, 1],
                    [1, 2],
                ]}
            />
            <House x={222} top={778} width={136} fill="#1b173c" tank />
            <House x={366} top={738} width={98} fill="#1f1a44" lit={[[1, 1]]} />
            <House x={472} top={800} width={128} fill="#1b173c" />
            <House
                x={608}
                top={770}
                width={98}
                fill="#1f1a44"
                lit={[[0, 0]]}
                tank
            />
            <House x={714} top={812} width={142} fill="#1b173c" />
            <House x={864} top={776} width={98} fill="#1f1a44" lit={[[1, 1]]} />
            <House x={970} top={806} width={130} fill="#1b173c" tank />
            <House
                x={1108}
                top={752}
                width={98}
                fill="#1f1a44"
                lit={[
                    [0, 0],
                    [1, 1],
                ]}
            />
            <House x={1214} top={790} width={134} fill="#1b173c" />
            <House
                x={1356}
                top={722}
                width={98}
                fill="#1f1a44"
                lit={[[1, 2]]}
                tank
            />
            <House
                x={1462}
                top={770}
                width={150}
                fill="#1b173c"
                lit={[[2, 0]]}
            />
        </>
    ),
    // Rain on banana leaves.
    rain: (id) => (
        <>
            <Sky
                id={id}
                stops={[
                    [0, '#1d2b3b'],
                    [0.6, '#33505f'],
                    [1, '#537379'],
                ]}
            />
            <path
                d="M0 700C200 640 420 660 640 690S1120 640 1300 668 1520 680 1600 660V900H0z"
                fill="#3b5a63"
            />
            <path
                d="M0 776C220 736 480 752 760 772S1280 738 1600 762V900H0z"
                fill="#2c464f"
            />
            <g
                stroke="#cfe3ea"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.28"
            >
                {spots(90, 1600, 880).map(({ x, y, size }) => (
                    <path key={x} d={`M${x} ${y}l${-7 * size} ${26 * size}`} />
                ))}
            </g>
            <Leaf
                at="translate(-60 930) rotate(-34) scale(1.25)"
                fill="#1d3b3a"
                vein="#335a52"
            />
            <Leaf
                at="translate(-50 950) rotate(2) scale(1.2)"
                fill="#264d46"
                vein="#3f6d5f"
            />
            <Leaf
                at="translate(1670 930) scale(-1.35 1.35) rotate(-30)"
                fill="#1d3b3a"
                vein="#335a52"
            />
            <Leaf
                at="translate(1650 955) scale(-1.2 1.2) rotate(6)"
                fill="#264d46"
                vein="#3f6d5f"
            />
        </>
    ),
    // A table under two lamps: a drip coffee, and the books.
    cafe: (id) => (
        <>
            <Sky
                id={id}
                stops={[
                    [0, '#2c181d'],
                    [0.7, '#4d2b2c'],
                    [1, '#633835'],
                ]}
            />
            {[250, 1350].map((x) => (
                <g key={x}>
                    <path
                        d={`M${x - 56} 212L${x - 290} 784H${x + 290}L${x + 56} 212z`}
                        fill="#ffcf8a"
                        opacity="0.07"
                    />
                    <path d={`M${x} 0v128`} stroke="#1d0f14" strokeWidth="5" />
                    <path
                        d={`M${x - 74} 208q6-82 74-82t74 82z`}
                        fill="#8c3f4c"
                    />
                    <ellipse cx={x} cy="208" rx="74" ry="9" fill="#ffd894" />
                </g>
            ))}
            <rect y="784" width="1600" height="116" fill="#7c4a37" />
            <rect y="784" width="1600" height="10" fill="#935b43" />
            <g>
                <path
                    d="M196 700h108l-12 92q-1 8-9 8h-66q-8 0-9-8z"
                    fill="#e9d6c4"
                    opacity="0.35"
                />
                <path
                    d="M201 738h98l-7 54q-1 8-9 8h-66q-8 0-9-8z"
                    fill="#2a130f"
                />
                <path
                    d="M206 776h88l-2 16q-1 8-9 8h-66q-8 0-9-8z"
                    fill="#f0dcc0"
                />
                <rect
                    x="180"
                    y="690"
                    width="140"
                    height="11"
                    rx="5"
                    fill="#b9b3b5"
                />
                <path d="M206 690v-46h88v46z" fill="#d4ced0" />
                <rect
                    x="198"
                    y="632"
                    width="104"
                    height="13"
                    rx="6"
                    fill="#b9b3b5"
                />
                <circle cx="250" cy="627" r="8" fill="#8f888b" />
            </g>
            <g>
                <rect
                    x="1220"
                    y="762"
                    width="250"
                    height="34"
                    rx="5"
                    fill="#a9445c"
                />
                <rect
                    x="1240"
                    y="730"
                    width="216"
                    height="33"
                    rx="5"
                    fill="#c79a4b"
                />
                <rect
                    x="1230"
                    y="700"
                    width="228"
                    height="31"
                    rx="5"
                    fill="#4d6f6d"
                />
                <path
                    d="M1252 762v34M1268 730v33M1254 700v31"
                    stroke="#fff"
                    strokeWidth="6"
                    opacity="0.35"
                />
            </g>
        </>
    ),
};

/** Fills the box around it, behind everything else there. */
export function SceneView({
    scene,
    dim = 0,
    small,
}: {
    scene: Scene;
    /** Only pictures need it, the drawings are dark already. */
    dim?: number;
    /** One of many to choose from. */
    small?: boolean;
}) {
    const drawing = drawings.find((name) => name === scene);
    if (drawing) return <Drawn name={drawing} />;
    const name = scene.slice(scene.indexOf(':') + 1);
    return (
        <>
            {scene.startsWith('own:') ? (
                <Own id={name} />
            ) : (
                <Collected file={name} small={small} />
            )}
            {dim > 0 && (
                <div
                    aria-hidden
                    className="bg-foreground absolute inset-0"
                    style={{ opacity: dim }}
                />
            )}
        </>
    );
}

function Collected({ file, small }: { file: string; small?: boolean }) {
    // It may have left the collection since somebody chose it.
    if (!collection.some((photo) => photo.file === file))
        return <Drawn name="dusk" />;
    return (
        <Image
            fill
            src={`/scenes/${file}`}
            alt=""
            sizes={small ? '12rem' : 'max(100vw, 178vh)'}
            preload={!small}
            className="object-cover"
        />
    );
}

function Own({ id }: { id: string }) {
    const { own } = useOwnPictures();
    if (!own) return <Drawn name="none" />;
    const picture = own.find((one) => one.id === id);
    if (!picture) return <Drawn name="dusk" />;
    return (
        // eslint-disable-next-line @next/next/no-img-element -- it is in this browser only, where the optimizer cannot reach it
        <img
            src={picture.url}
            alt=""
            className="absolute inset-0 size-full object-cover"
        />
    );
}

function Drawn({ name }: { name: Drawing }) {
    const id = useId();
    if (name === 'none')
        return <div aria-hidden className="bg-foreground absolute inset-0" />;
    return (
        <svg
            aria-hidden
            viewBox="0 0 1600 900"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-0 size-full"
        >
            {pictures[name](id)}
        </svg>
    );
}
