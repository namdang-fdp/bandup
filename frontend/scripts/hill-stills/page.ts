// Runs in the browser that index.ts opens.
import { createHill, type HillShot } from '../../src/features/town/hill/view';

const FONT = '"Baloo 2"';
const still = { pointer: { x: 0, y: 0 }, dt: 1 / 60 };

async function paint(
    width: number,
    height: number,
    dpr: number,
    shot: Pick<HillShot, 'p' | 'evening'>,
) {
    const canvas = document.createElement('canvas');
    const hill = await createHill(canvas, FONT, width > height);
    hill.resize(width, height, dpr);
    hill.draw({ ...still, ...shot });
    return { canvas, done: hill.dispose };
}

async function ready() {
    await document.fonts.load(`800 64px ${FONT}`, 'Ngõ Bậc cà phê');
    if (!document.fonts.check(`800 64px ${FONT}`, 'Ngõ'))
        throw new Error('Baloo 2 did not load');
}

async function picture(
    size: [width: number, height: number, dpr: number],
    shot: Pick<HillShot, 'p' | 'evening'>,
) {
    await ready();
    const { canvas, done } = await paint(...size, shot);
    const url = canvas.toDataURL('image/webp', 0.74);
    done();
    return url;
}

/** The card other sites show for a link: the hill with the headline on its sky. */
async function share(lines: string[], logo: string) {
    await ready();
    const { canvas, done } = await paint(1200, 630, 1, { p: 0 });
    const card = document.createElement('canvas');
    [card.width, card.height] = [1200, 630];
    const pen = card.getContext('2d')!;
    pen.drawImage(canvas, 0, 0, 1200, 630);
    done();
    const mark = new Image();
    mark.src = logo;
    await mark.decode();
    pen.drawImage(mark, 60, 48, 159, 50);
    pen.fillStyle = '#351d2d';
    pen.font = `800 84px ${FONT}`;
    lines.forEach((line, i) => pen.fillText(line, 60, 200 + i * 92));
    return card.toDataURL('image/jpeg', 0.88);
}

Object.assign(window, { picture, share });
