import type { ReactNode } from 'react';
import {
    blue,
    cream,
    Drawing,
    ink,
    mint,
    orange,
    pink,
    yellow,
} from '@/components/covers/drawing';
import type { IdeaQuestion } from '../api/ideas';

const pictures: Record<IdeaQuestion['topic'], ReactNode> = {
    ENVIRONMENT: (
        <>
            <path d="M160 108V62" />
            <path d="M160 78q-50 4-54-44 50-4 54 44z" fill={mint} />
            <path d="M160 64q4-46 56-44 0 46-56 44z" fill={mint} />
            <path d="M112 108h96l-12 56h-72z" fill={orange} />
            <rect x="102" y="96" width="116" height="20" rx="8" fill={yellow} />
        </>
    ),
    EDUCATION: (
        <>
            <path d="M108 88v40q52 32 104 0V88" fill={pink} />
            <path d="M160 28 270 74l-110 46L50 74z" fill={blue} />
            <path d="M160 74q60 4 84 14v38" fill="none" />
            <path d="M244 124l-10 34h20z" fill={yellow} />
        </>
    ),
    TECHNOLOGY: (
        <>
            <rect x="82" y="28" width="156" height="104" rx="12" fill={ink} />
            <rect x="96" y="42" width="128" height="76" rx="4" fill={blue} />
            <path
                d="m126 66-14 14 14 14M194 66l14 14-14 14M168 60l-16 40"
                fill="none"
            />
            <path d="M58 136h204l-12 24H70z" fill={cream} />
            <path d="M142 136h36" stroke={pink} strokeWidth="9" />
        </>
    ),
    HEALTH: (
        <>
            <path
                d="M160 160C76 112 84 34 126 34c22 0 34 24 34 24s12-24 34-24c42 0 50 78-34 126z"
                fill={pink}
            />
            <path
                d="M104 96h26l12-24 20 46 14-22h40"
                fill="none"
                stroke={cream}
                strokeWidth="9"
            />
        </>
    ),
    TRAVEL: (
        <>
            <path
                d="M130 56V34a10 10 0 0 1 10-10h40a10 10 0 0 1 10 10v22"
                fill="none"
                strokeWidth="9"
            />
            <rect
                x="78"
                y="54"
                width="164"
                height="104"
                rx="16"
                fill={orange}
            />
            <path d="M112 54v104M208 54v104" stroke={ink} />
            <circle cx="160" cy="104" r="22" fill={cream} />
            <path
                d="m160 90 5 10 10 4-10 4-5 10-5-10-10-4 10-4z"
                fill={yellow}
                strokeWidth="3"
            />
            <path d="M100 166h.1M220 166h.1" strokeWidth="14" />
        </>
    ),
    FAMILY: (
        <>
            <path d="M90 84h140v78H90z" fill={cream} />
            <path d="M208 58V28h20v46" fill={orange} />
            <path d="M160 18 66 92h188z" fill={pink} />
            <path d="M144 162v-34a16 16 0 0 1 32 0v34z" fill={yellow} />
            <path
                d="M160 82c-16-10-12-22-5-20 4 1 5 5 5 5s1-4 5-5c7-2 11 10-5 20z"
                fill={cream}
                strokeWidth="4"
            />
        </>
    ),
};
const grounds: Record<IdeaQuestion['kind'], string> = {
    SPEAKING_1: '#ffe08a',
    SPEAKING_3: '#c9b6f2',
    WRITING: '#bfe6d8',
};

/** What a question is about, on the colour of its kind. */
export const IdeaCover = ({
    topic,
    kind,
}: Pick<IdeaQuestion, 'topic' | 'kind'>) => (
    <Drawing ground={grounds[kind]}>{pictures[topic]}</Drawing>
);
