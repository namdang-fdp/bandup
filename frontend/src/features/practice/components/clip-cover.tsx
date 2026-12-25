import type { ReactNode } from 'react';

// Drawn like Bu: one dark outline and flat colours.
const ink = '#351d2d';
const cream = '#fffaf7';
const pink = '#ef6a9b';
const yellow = '#ffd75e';

/** The head of Bu, 256 wide and high. */
const Bu = ({ fur = cream, ear = '#ba4374', ...place }) => (
    <g strokeWidth="9" {...place}>
        <path d="M84 124V46" strokeWidth="49" />
        <path d="M84 124V46" stroke={fur} strokeWidth="31" />
        <path d="M172 124V46" strokeWidth="49" />
        <path d="M172 124V46" stroke={ear} strokeWidth="31" />
        <path
            d="M48 172c0-54 34-72 80-72s80 18 80 72c0 44-34 66-80 66s-80-22-80-66z"
            fill={fur}
        />
        <g stroke="none">
            <ellipse cx="80" cy="190" rx="13" ry="8" fill="#f2a3c0" />
            <ellipse cx="176" cy="190" rx="13" ry="8" fill="#f2a3c0" />
            <ellipse cx="104" cy="166" rx="9" ry="12" fill={ink} />
            <ellipse cx="152" cy="166" rx="9" ry="12" fill={ink} />
            <path
                d="M121 184h14a3 3 0 0 1 2 5l-7 6a2 2 0 0 1-4 0l-7-6a3 3 0 0 1 2-5z"
                fill="#ba4374"
            />
        </g>
        <path d="M116 196q6 7 12 0 6 7 12 0" fill="none" strokeWidth="6" />
    </g>
);

type Scene = { ground: string; art: ReactNode };

// Those of tests keep to the right: the part is written on the left.
const announcement: Scene = {
    ground: yellow,
    art: (
        <>
            <path d="m196 104 10 42h20l-9-36z" fill="#ba4374" />
            <path d="M190 74 254 40v104l-64-34z" fill={cream} />
            <rect x="160" y="70" width="34" height="44" rx="10" fill={pink} />
            <ellipse cx="254" cy="92" rx="15" ry="52" fill={pink} />
            <ellipse cx="256" cy="92" rx="5" ry="18" fill={ink} />
            <path d="M282 72q12 20 0 40M297 56q22 36 0 72" fill="none" />
        </>
    ),
};
const conversation: Scene = {
    ground: '#9ad8c2',
    art: (
        <>
            <path
                d="M160 14h46a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10h-16l-10 12-2-12h-18a10 10 0 0 1-10-10V24a10 10 0 0 1 10-10z"
                fill={cream}
            />
            <path d="M166 34h.1M183 34h.1M200 34h.1" strokeWidth="7" />
            <path
                d="M242 28h46a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10h-18l-2 11-10-11h-16a10 10 0 0 1-10-10V38a10 10 0 0 1 10-10z"
                fill={yellow}
            />
            <path d="M248 46h34" />
            <Bu transform="translate(132 78) scale(.42)" />
            <Bu
                transform="translate(214 88) scale(.42)"
                fur="#f2a3c0"
                ear={cream}
            />
        </>
    ),
};
const talk: Scene = {
    ground: '#a9c8ff',
    art: (
        <>
            <rect x="150" y="18" width="150" height="96" rx="8" fill={cream} />
            <path d="M166 38h34M166 54h22M166 70h28" />
            <path d="M270 58V40M284 58V32" stroke={pink} strokeWidth="8" />
            <Bu transform="translate(166 40) scale(.46)" />
            <path d="M174 150h114l-8 40h-98z" fill="#ff8a3d" />
            <path d="M166 140h130v12H166z" fill={yellow} />
            <path d="M284 138q4-14-6-22" fill="none" />
            <circle cx="276" cy="114" r="7" fill={ink} />
        </>
    ),
};

/** By the kind of recording each part of the exam plays. */
const parts: Record<string, Scene> = {
    VSTEP_1: announcement,
    VSTEP_2: conversation,
    VSTEP_3: talk,
    IELTS_1: conversation,
    IELTS_2: announcement,
    IELTS_3: conversation,
    IELTS_4: talk,
};

const letter = (x: number, y: number, fill: string, text: string) => (
    <>
        <rect x={x} y={y} width="58" height="58" rx="10" fill={fill} />
        <text
            x={x + 29}
            y={y + 42}
            textAnchor="middle"
            fontSize="36"
            fontWeight="800"
            fill={ink}
            stroke="none"
        >
            {text}
        </text>
    </>
);

const topics: Record<string, Scene> = {
    // A piece of cake.
    IDIOM: {
        ground: '#f7b3cb',
        art: (
            <>
                <ellipse cx="160" cy="150" rx="98" ry="14" fill={cream} />
                <path d="M92 86h136v60H92z" fill={yellow} />
                <path d="M92 110h136v12H92z" fill={pink} />
                <path
                    d="M92 88 204 50q24 8 24 38v8q-9 12-18 0-9 14-20 0-10 12-20 0-10 14-20 0-10 12-20 0-10 12-20 0-10 10-18 0z"
                    fill={cream}
                />
                <path d="M186 40q2-16 16-20" fill="none" />
                <circle cx="184" cy="50" r="13" fill="#ba4374" />
            </>
        ),
    },
    DAILY_LIFE: {
        ground: '#ffb884',
        art: (
            <>
                <ellipse cx="156" cy="152" rx="86" ry="12" fill={yellow} />
                <path
                    d="M204 88h16a20 20 0 0 1 0 40h-20"
                    fill="none"
                    strokeWidth="14"
                />
                <path
                    d="M204 88h16a20 20 0 0 1 0 40h-20"
                    fill="none"
                    stroke={cream}
                    strokeWidth="5"
                />
                <path
                    d="M106 74h100v46a30 30 0 0 1-30 30h-40a30 30 0 0 1-30-30z"
                    fill={cream}
                />
                <path
                    d="M156 126c-28-16-20-34-9-32 6 1 9 7 9 7s3-6 9-7c11-2 19 16-9 32z"
                    fill={pink}
                />
                <path
                    d="M134 58q-9-10 0-20t0-20M156 58q-9-10 0-20t0-20M178 58q-9-10 0-20t0-20"
                    fill="none"
                />
            </>
        ),
    },
    FILM: {
        ground: '#c9b6f2',
        art: (
            <>
                <rect
                    x="96"
                    y="72"
                    width="128"
                    height="84"
                    rx="8"
                    fill={cream}
                />
                <path d="M96 72h128v20H96z" fill={ink} />
                <g transform="rotate(-14 96 72)">
                    <rect
                        x="96"
                        y="50"
                        width="128"
                        height="22"
                        rx="4"
                        fill={yellow}
                    />
                    <path
                        d="m116 50-10 22h18l10-22zM152 50l-10 22h18l10-22zM188 50l-10 22h18l10-22z"
                        fill={ink}
                        stroke="none"
                    />
                </g>
                <path d="M148 106v36l32-18z" fill={pink} />
            </>
        ),
    },
    SCIENCE: {
        ground: '#a5dccb',
        art: (
            <>
                <path
                    d="M124 30v42l-34 64a12 12 0 0 0 11 18h82a12 12 0 0 0 11-18l-34-64V30"
                    fill={cream}
                />
                <path
                    d="m108 104-18 32a12 12 0 0 0 11 18h82a12 12 0 0 0 11-18l-18-32q-17-10-34 0t-34 0z"
                    fill={pink}
                />
                <path d="M114 28h56" strokeWidth="9" />
                <circle cx="126" cy="130" r="6" fill={cream} />
                <circle cx="156" cy="136" r="9" fill={cream} />
                <circle cx="232" cy="62" r="20" fill={yellow} />
                <path
                    d="M213 70c-14 8-18 14-14 17 6 5 26-3 42-15s24-24 19-29c-3-3-11 0-20 5"
                    fill="none"
                />
            </>
        ),
    },
    // Subject, verb, object.
    GRAMMAR: {
        ground: '#bcd3ff',
        art: (
            <>
                <path d="M54 152h212" />
                {letter(68, 92, pink, 'S')}
                {letter(131, 92, yellow, 'V')}
                {letter(194, 92, '#9ad8c2', 'O')}
                <path d="M97 78q32-36 63-8M148 70l13 2 1-13" fill="none" />
            </>
        ),
    },
};

/** Bu with headphones on. */
const anything: Scene = {
    ground: '#dccdf5',
    art: (
        <g transform="translate(76 10) scale(.66)">
            <Bu />
            <path
                d="M44 162C44 78 212 78 212 162"
                fill="none"
                strokeWidth="24"
            />
            <path
                d="M44 162C44 78 212 78 212 162"
                fill="none"
                stroke={yellow}
                strokeWidth="11"
            />
            <g strokeWidth="8" fill={pink}>
                <rect x="22" y="146" width="34" height="58" rx="15" />
                <rect x="200" y="146" width="34" height="58" rx="15" />
            </g>
        </g>
    ),
};

/** What a clip without a picture of its own shows: its topic, or what its part of the exam plays. */
export function ClipCover({
    source,
    topic,
    partCode,
}: {
    source: string;
    topic: string | null;
    partCode: string | null;
}) {
    const { ground, art } =
        (partCode
            ? parts[`${source}_${partCode.split('_').at(-1)}`]
            : topics[topic ?? '']) ?? anything;
    return (
        <svg
            aria-hidden
            viewBox="0 0 320 180"
            preserveAspectRatio="xMidYMid slice"
            className="ease-smooth-out absolute inset-0 size-full transition-transform duration-250 group-hover:scale-104 motion-reduce:transition-none"
            style={{ background: ground }}
            stroke={ink}
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {/* Clear of the length in the corner. */}
            {partCode ? art : <g transform="translate(24)">{art}</g>}
        </svg>
    );
}
