import type { ReactNode } from 'react';
import type { Skill, TestTopic } from '@/lib/exam/exam-structure';
import {
    blue,
    Bu,
    cream,
    Drawing,
    ink,
    listeningBu,
    mint,
    numberOf,
    orange,
    pink,
    yellow,
} from './drawing';
import { Picture } from './picture';
import { topicDrawings } from './topic-drawings';

const grounds = [yellow, mint, blue, '#f7b3cb', '#ffb884', '#c9b6f2'];

/** Bu on one book for each skill. */
const allSkills = (
    <>
        <rect x="82" y="150" width="156" height="22" rx="6" fill={blue} />
        <rect x="96" y="128" width="138" height="22" rx="6" fill={pink} />
        <rect x="86" y="106" width="140" height="22" rx="6" fill={cream} />
        <path d="M104 150v22M118 128v22M108 106v22" />
        <path d="M184 161h36M180 139h36M174 117h34" strokeWidth="4" />
        <Bu transform="translate(104 -4) scale(.44)" />
        <path
            d="m250 34 6 14 14 6-14 6-6 14-6-14-14-6 14-6z"
            fill={cream}
            strokeWidth="4"
        />
        <path
            d="m66 62 5 11 11 5-11 5-5 11-5-11-11-5 11-5z"
            fill={cream}
            strokeWidth="4"
        />
    </>
);

const radio = (
    <>
        <path d="M196 62 236 18" />
        <circle cx="238" cy="16" r="6" fill={pink} />
        <path
            d="M116 62V46a10 10 0 0 1 10-10h50a10 10 0 0 1 10 10v16"
            fill="none"
        />
        <rect x="76" y="62" width="168" height="96" rx="16" fill={cream} />
        <circle cx="122" cy="110" r="32" fill={pink} />
        <circle cx="122" cy="110" r="12" fill={ink} stroke="none" />
        <rect x="170" y="78" width="58" height="22" rx="6" fill={yellow} />
        <path d="M194 78v22" strokeWidth="4" />
        <circle cx="182" cy="130" r="10" fill={mint} />
        <circle cx="214" cy="130" r="10" fill={blue} />
        <path
            d="M58 88q-12 22 0 44M40 78q-20 32 0 64M262 88q12 22 0 44M280 78q20 32 0 64"
            fill="none"
        />
    </>
);
const cassette = (
    <g transform="rotate(-6 160 90)">
        <rect x="68" y="36" width="184" height="112" rx="14" fill={pink} />
        <rect x="86" y="50" width="148" height="66" rx="8" fill={cream} />
        <path d="M100 64h84" strokeWidth="4" />
        <rect x="112" y="76" width="96" height="30" rx="15" fill={ink} />
        <circle cx="128" cy="91" r="8" fill={yellow} strokeWidth="3" />
        <circle cx="192" cy="91" r="8" fill={yellow} strokeWidth="3" />
        <path d="m104 148 9-20h94l9 20z" fill={yellow} />
        <path d="M136 139h.1M184 139h.1" strokeWidth="7" />
    </g>
);

const openBook = (
    <>
        <path
            d="M56 50q52-18 104 8 52-26 104-8v96q-52-16-104 10-52-26-104-10z"
            fill={pink}
        />
        <path d="M68 38q48-14 92 14v94q-44-24-92-12z" fill={cream} />
        <path d="M252 38q-48-14-92 14v94q44-24 92-12z" fill={cream} />
        <path
            d="M86 62q26-4 54 8M86 84q26-4 54 8M86 106q26-4 54 8M234 84q-26-4-54 8M234 106q-26-4-54 8"
            fill="none"
            strokeWidth="4"
        />
        <path d="M212 34v32l10-8 10 8V35" fill={yellow} />
    </>
);
const readingBu = (
    <>
        <Bu transform="translate(97 0) scale(.5)" />
        <path
            d="M66 98q48-12 94 10 46-22 94-10v62q-48-10-94 10-46-20-94-10z"
            fill={yellow}
        />
        <path d="M160 108v62" />
        <path
            d="M84 118q28-4 56 8M84 136q28-4 56 8M236 118q-28-4-56 8M236 136q-28-4-56 8"
            fill="none"
            strokeWidth="4"
        />
    </>
);
const lens = (
    <>
        <rect x="82" y="20" width="118" height="142" rx="10" fill={cream} />
        <path
            d="M102 46h60M102 68h78M102 90h40M102 112h34M102 134h46"
            strokeWidth="4"
        />
        <path d="m214 126 34 34" strokeWidth="22" />
        <path d="m214 126 34 34" stroke={orange} strokeWidth="11" />
        <circle cx="188" cy="100" r="38" fill={blue} />
        <path d="M168 92h38M168 110h26" strokeWidth="6" />
    </>
);

const pencil = (
    <g transform="rotate(42 206 88)">
        <path d="M192 30h28v96l-14 26-14-26z" fill={yellow} />
        <path d="M192 30h28v18h-28z" fill={pink} />
        <path d="M192 126h28l-14 26z" fill={cream} />
        <path d="m202 145 4 7 4-7z" fill={ink} />
    </g>
);
const letterAndPencil = (
    <>
        <rect x="74" y="18" width="122" height="146" rx="10" fill={cream} />
        <path d="M94 44h72M94 66h82M94 88h60M94 110h44" strokeWidth="4" />
        <path d="M94 136q8-12 16 0t16 0 16 0" fill="none" stroke={pink} />
        {pencil}
    </>
);
const writingBu = (
    <>
        <Bu transform="translate(97 -2) scale(.5)" />
        <path d="M50 118h220l14 52H36z" fill={orange} />
        <path d="m112 128 96 0 8 32H104z" fill={cream} />
        <path d="M124 140h52M122 150h34" strokeWidth="4" />
        <g transform="translate(118 62) scale(.6)">{pencil}</g>
    </>
);
const typewriter = (
    <>
        <rect x="106" y="14" width="108" height="78" rx="6" fill={cream} />
        <path d="M124 34h72M124 52h52" strokeWidth="4" />
        <rect x="78" y="74" width="164" height="20" rx="10" fill={ink} />
        <path d="M90 94h140l22 68H68z" fill={mint} />
        <g fill={cream} strokeWidth="4">
            <circle cx="112" cy="114" r="7" />
            <circle cx="136" cy="114" r="7" />
            <circle cx="160" cy="114" r="7" />
            <circle cx="184" cy="114" r="7" />
            <circle cx="208" cy="114" r="7" />
        </g>
        <rect x="112" y="134" width="96" height="14" rx="7" fill={pink} />
    </>
);

const microphone = (
    <>
        <path d="M160 128v26M124 160h72" strokeWidth="9" />
        <path d="M114 74v10a46 46 0 0 0 92 0V74" fill="none" />
        <rect x="132" y="16" width="56" height="96" rx="28" fill={pink} />
        <path d="M132 60h56" />
        <path d="M148 38h.1M172 38h.1M160 48h.1" strokeWidth="7" />
        <path
            d="M84 48q-14 24 0 48M62 36q-24 36 0 72M236 48q14 24 0 48M258 36q24 36 0 72"
            fill="none"
        />
    </>
);
const bubbles = (
    <>
        <path
            d="M74 24h112a16 16 0 0 1 16 16v44a16 16 0 0 1-16 16h-66l-26 24 2-24H74a16 16 0 0 1-16-16V40a16 16 0 0 1 16-16z"
            fill={cream}
        />
        <path d="M84 50h92M84 72h58" strokeWidth="6" />
        <path
            d="M176 84h70a16 16 0 0 1 16 16v26a16 16 0 0 1-16 16h-4l4 22-28-22h-42a16 16 0 0 1-16-16v-26a16 16 0 0 1 16-16z"
            fill={pink}
        />
        <path d="M188 113h.1M211 113h.1M234 113h.1" strokeWidth="10" />
    </>
);
const speakingBu = (
    <>
        <Bu transform="translate(50 48) scale(.52)" />
        <path
            d="M192 22h70a14 14 0 0 1 14 14v42a14 14 0 0 1-14 14h-46l-28 22 6-26a14 14 0 0 1-16-12V36a14 14 0 0 1 14-14z"
            fill={yellow}
        />
        <text
            x="226"
            y="72"
            textAnchor="middle"
            fontSize="40"
            fontWeight="800"
            fill={ink}
            stroke="none"
        >
            Aa
        </text>
    </>
);

const pictures: Record<Skill, ReactNode[]> = {
    LISTENING: [listeningBu, radio, cassette],
    READING: [openBook, readingBu, lens],
    WRITING: [letterAndPencil, writingBu, typewriter],
    SPEAKING: [microphone, bubbles, speakingBu],
};

/** The drawing of one part: of its topic when it has one, else of its skill. Fills its parent. */
export function PartDrawing({
    part: { sectionId, skill, topic },
}: {
    part: { sectionId: string; skill: Skill; topic: TestTopic | null };
}) {
    const number = numberOf(sectionId);
    const own = pictures[skill];
    return (
        <Drawing ground={grounds[Math.floor(number / 3) % grounds.length]}>
            {(topic && topicDrawings[topic]) ?? own[number % own.length]}
        </Drawing>
    );
}

/** The uploaded picture of a test, or a drawing that always stays the same for it. Fills its parent. */
export function TestCover({
    test: { id, skills, coverUrl },
}: {
    test: { id: string; skills: Skill[]; coverUrl?: string | null };
}) {
    const number = numberOf(id);
    // A file may name a skill no exam has.
    const own = skills.length === 1 ? pictures[skills[0]] : undefined;
    const ground = grounds[Math.floor(number / 3) % grounds.length];
    return (
        <>
            <Drawing ground={ground}>
                {own ? own[number % own.length] : allSkills}
            </Drawing>
            <Picture url={coverUrl} />
        </>
    );
}
