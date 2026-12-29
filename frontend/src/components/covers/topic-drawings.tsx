import type { ReactNode } from 'react';
import type { TestTopic } from '@/lib/exam/exam-structure';
import { blue, cream, ink, orange, pink, yellow } from './drawing';

const leaf = '#5fae7d';

const car = (
    <>
        <path d="M30 152h260" />
        <path d="M62 96h40l22-42h66l26 42h42v44H62z" fill={pink} />
        <path d="M134 66h22v30h-38zM168 66h16l16 30h-32z" fill={cream} />
        <circle cx="104" cy="140" r="20" fill={yellow} />
        <circle cx="216" cy="140" r="20" fill={yellow} />
        <path d="M46 84q-12-12 0-22t0-22M66 74q-10-10 0-18t0-18" fill="none" />
    </>
);

const city = (
    <>
        <path d="M30 158h260" />
        <path d="M58 76h52v82H58z" fill={pink} />
        <path d="M122 34h64v124h-64z" fill={cream} />
        <path d="M198 88h62v70h-62z" fill={yellow} />
        <path d="m116 34 38-22 38 22z" fill={orange} />
        <path
            d="M76 96h16M76 118h16M140 58h28M140 82h28M140 106h28M216 108h26M216 130h26"
            strokeWidth="6"
        />
    </>
);

const globe = (
    <>
        <circle cx="156" cy="80" r="56" fill={blue} />
        <path
            d="M124 46q22-10 36 6t-6 26-22 24-20-24 12-32zM176 66q22 2 26 20t-20 26-14-20 8-26z"
            fill={leaf}
        />
        <path d="M200 24q40 56-8 108" fill="none" />
        <path d="M156 138v16M118 160h78" strokeWidth="9" />
    </>
);

const plant = (
    <>
        <path d="M104 104h112l-12 58h-88z" fill={orange} />
        <path d="M96 90h128v18H96z" fill={yellow} />
        <path d="M160 90V40" fill="none" />
        <path d="M160 62c-8-32-40-36-56-30 4 24 28 40 56 30z" fill={leaf} />
        <path d="M160 48c6-30 36-36 54-28-4 24-28 38-54 28z" fill={leaf} />
    </>
);

const robot = (
    <>
        <path d="M160 44V22" />
        <circle cx="160" cy="18" r="8" fill={pink} />
        <rect x="100" y="44" width="120" height="84" rx="20" fill={cream} />
        <circle cx="136" cy="80" r="12" fill={blue} />
        <circle cx="184" cy="80" r="12" fill={blue} />
        <path d="M138 106h44M88 74v26M232 74v26" />
        <path d="M118 128h84l12 34H106z" fill={yellow} />
    </>
);

const school = (
    <>
        <path d="m160 28 104 42-104 42L56 70z" fill={ink} />
        <path d="M102 92v36q58 36 116 0V92l-58 22z" fill={pink} />
        <path d="M246 78v52" />
        <circle cx="246" cy="138" r="9" fill={yellow} />
    </>
);

const space = (
    <>
        <circle cx="160" cy="92" r="50" fill={pink} />
        <path
            d="M118 74q36 16 84 0M112 104q46 20 96 0"
            fill="none"
            strokeWidth="4"
        />
        <path
            d="M112 104c-34 16-46 30-38 36 12 10 60-6 104-30s76-50 68-60c-6-8-24-2-46 8"
            fill="none"
        />
        <path d="M62 40h.1M250 130h.1M92 22h.1M266 38h.1" strokeWidth="9" />
        <rect x="232" y="78" width="26" height="18" rx="3" fill={yellow} />
        <path d="M232 87h-14M258 87h14" />
    </>
);

const stones = (
    <>
        <path d="M40 156h240" />
        <path
            d="M70 60h26v96H70zM128 60h26v96h-26zM176 60h26v96h-26zM234 60h26v96h-26z"
            fill={cream}
        />
        <path d="M60 38h104v24H60zM166 38h104v24H166z" fill={blue} />
        <circle cx="165" cy="22" r="11" fill={orange} />
        <path d="M80 92v20M190 100v24" strokeWidth="4" />
    </>
);

/** A topic without a picture of its own gets one of its skill. */
export const topicDrawings: Partial<Record<TestTopic, ReactNode>> = {
    EDUCATION: school,
    ENVIRONMENT: plant,
    NATURE: plant,
    TECHNOLOGY: robot,
    SCIENCE: space,
    HISTORY: stones,
    SOCIETY: city,
    TRAVEL: car,
    CULTURE: globe,
};
