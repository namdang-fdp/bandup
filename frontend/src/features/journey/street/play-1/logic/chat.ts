/** What stands on the phone. It comes from what you have solved, so a reload shows the same. */
import type { Text, Line } from '../../../data/types';
import { FRAMES } from '../../../data/story';
import { sentence } from '../../logic/sentence';
import { IN_PHOTO, nextStep, partOf, type Game } from './game';
import { notes, steps, stepOf, type StepId } from '../data/talk';

export type Message = {
    key: string;
    by: 'bu' | 'shop' | 'app';
    text: Text;
    /** Only in English, because to understand it is the game. */
    puzzle?: boolean;
    /** The picture of the driver: small and blurred, or the large one. */
    photo?: 'blurred' | 'sharp';
    link?: boolean;
};
/** Something wrong that you sent, and what the shop thought it meant. */
export type Slip = { id: StepId; text: string; reply: Line };

const HOLE = '▒▒▒▒▒';
export function chatOf(
    game: Game,
    /** You have been in the signal since the last lightning. */
    online: boolean,
    slip?: Slip,
): Message[] {
    // Why Bu is out here with a phone
    const list: Message[] = [
        { key: 'app', by: 'app', text: FRAMES[0].lines[0] },
    ];
    const wrong = (id: StepId) => {
        if (slip?.id !== id) return;
        list.push(
            {
                key: `slip ${game.missed[id]}`,
                by: 'bu',
                text: { en: slip.text, vi: '' },
            },
            {
                key: `reply ${game.missed[id]}`,
                by: 'shop',
                text: slip.reply,
            },
        );
    };
    const part = partOf(game);
    const order = ['hook', 'done', 'order'].includes(part);
    for (const step of steps) {
        const { id, from, meaning, reply } = step;
        const photo = IN_PHOTO.some((each) => each === id);
        if (id === 'request' && order && (online || game.solved.includes(id)))
            list.push({
                key: 'order',
                by: 'shop',
                text: notes.order,
                link: true,
            });
        if (!game.solved.includes(id)) {
            // The storm has left a hole in it.
            if (online && from === 'shop' && nextStep(game) === id)
                list.push({
                    key: id,
                    by: 'shop',
                    puzzle: true,
                    text: {
                        en: sentence(step, [
                            step.answer[0].endsWith('.') ? `${HOLE}.` : HOLE,
                        ]),
                        vi: '',
                    },
                });
            wrong(id);
            continue;
        }
        const own = sentence(step, step.answer);
        if (id !== 'request' && id !== 'strange')
            list.push({ key: id, by: from, text: { en: own, vi: meaning } });
        if (reply.who === 'shop' && reply.en !== own && !photo)
            list.push({ key: `${id} reply`, by: 'shop', text: reply });
        if (id === 'image')
            list.push({
                key: 'blurred',
                by: 'shop',
                text: { en: '', vi: '' },
                photo: 'blurred',
            });
        if (id === 'callBack')
            list.push(
                {
                    key: 'sharp',
                    by: 'shop',
                    text: { en: '', vi: '' },
                    photo: 'sharp',
                },
                {
                    key: 'stood',
                    by: 'shop',
                    text: notes.photo,
                    puzzle: !game.matched,
                },
            );
    }
    return list;
}

export const wrongOf = (id: StepId, pieces: readonly string[], reply: Line) =>
    ({
        id, // Lines of the order are sent as they are.
        text: stepOf(id).page === 2 ? pieces[0] : sentence(stepOf(id), pieces),
        reply,
    }) satisfies Slip;
