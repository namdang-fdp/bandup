import type { VRM } from '@pixiv/three-vrm';
import { Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
    Examiner,
    type Cue,
    type Mood,
} from '@/features/speaking/stage/examiner';
import {
    gestures,
    handsAt,
    rests,
    type GestureName,
} from '@/features/speaking/stage/gestures';
import { seeded } from '@/features/speaking/stage/maths';
import { planSpeech, type Word } from '@/features/speaking/stage/speech';

/** A skeleton with the measures of a person, as three-vrm would give it to us. */
function person() {
    const bones = new Map<string, Object3D>();
    const root = new Object3D();
    const add = (name: string, parent: string | null, at: number[]) => {
        const bone = new Object3D();
        bone.position.set(at[0], at[1], at[2]);
        (parent ? bones.get(parent)! : root).add(bone);
        bones.set(name, bone);
    };
    add('hips', null, [0, 0.95, 0]);
    add('spine', 'hips', [0, 0.1, 0]);
    add('chest', 'spine', [0, 0.12, 0]);
    add('upperChest', 'chest', [0, 0.12, 0]);
    add('neck', 'upperChest', [0, 0.18, 0]);
    add('head', 'neck', [0, 0.08, 0]);
    for (const [side, out] of [
        ['left', 1],
        ['right', -1],
    ] as const) {
        add(`${side}Shoulder`, 'upperChest', [0.04 * out, 0.12, 0]);
        add(`${side}UpperArm`, `${side}Shoulder`, [0.13 * out, 0, 0]);
        add(`${side}LowerArm`, `${side}UpperArm`, [0.27 * out, 0, 0]);
        add(`${side}Hand`, `${side}LowerArm`, [0.25 * out, 0, 0]);
        add(`${side}IndexProximal`, `${side}Hand`, [0.09 * out, 0, 0.02]);
        add(`${side}UpperLeg`, 'hips', [0.09 * out, -0.05, 0]);
        add(`${side}LowerLeg`, `${side}UpperLeg`, [0, -0.42, 0]);
    }
    const face: Record<string, number> = {};
    const vrm = {
        scene: root,
        humanoid: {
            getNormalizedBoneNode: (name: string) => bones.get(name) ?? null,
            resetNormalizedPose: () => {},
        },
        expressionManager: {
            setValue: (name: string, value: number) => (face[name] = value),
        },
        update: () => {},
    } as unknown as VRM;
    return { vrm, bones, face };
}

const seat = {
    hips: new Vector3(0, 0.51, 0.03),
    desk: new Vector3(0, 0.735, 0.28),
    paper: new Vector3(-0.31, 0.735, 0.53),
};
const eye = new Vector3(0, 1.24, 1.72);
const step = 1 / 60;

function seated(still = false) {
    const body = person();
    const examiner = new Examiner(body.vrm, seat, still, seeded(1));
    const at = (name: string) =>
        body.bones.get(name)!.getWorldPosition(new Vector3());
    return { ...body, examiner, at };
}
const mood = (name: Mood): Cue => ({ mood: name });

describe('the examiner', () => {
    it('sits on the chair with both hands on the table', () => {
        const { examiner, at } = seated();
        examiner.settle(mood('waiting'), eye);
        expect(at('hips').distanceTo(seat.hips)).toBeLessThan(0.001);
        for (const hand of ['leftHand', 'rightHand']) {
            const { x, y, z } = at(hand);
            expect(y).toBeGreaterThan(seat.desk.y + 0.015);
            expect(y).toBeLessThan(seat.desk.y + 0.09);
            expect(z).toBeGreaterThan(seat.desk.z);
            expect(Math.abs(x)).toBeLessThan(0.2);
        }
        // Left is left, and the elbows are outside and below the shoulders.
        expect(at('leftHand').x).toBeGreaterThan(at('rightHand').x);
        expect(at('leftLowerArm').x).toBeGreaterThan(
            at('leftUpperArm').x - 0.02,
        );
        expect(at('leftLowerArm').y).toBeLessThan(at('leftUpperArm').y);
    });

    it('never tears an arm, wherever a gesture sends the hand', () => {
        const { examiner, at } = seated();
        for (const name of Object.keys(gestures) as GestureName[]) {
            examiner.play(name);
            for (let t = 0; t < 3; t += step) {
                examiner.update(step, mood('waiting'), eye);
                for (const side of ['left', 'right']) {
                    const elbow = at(`${side}LowerArm`);
                    expect(elbow.distanceTo(at(`${side}UpperArm`))).toBeCloseTo(
                        0.27,
                        5,
                    );
                    expect(elbow.distanceTo(at(`${side}Hand`))).toBeCloseTo(
                        0.25,
                        5,
                    );
                    expect(at(`${side}Hand`).y).toBeGreaterThan(seat.desk.y);
                }
            }
        }
    });

    it('moves smoothly through a whole conversation', () => {
        const { examiner, bones, at } = seated();
        const text =
            'Good. Which of these options is the best one, and why? Tell me about your reasons.';
        const words: Word[] = text.split(' ').map((w, i) => [w, i * 320, 280]);
        const line = {
            clock: () => 0,
            visemes: [],
            plan: planSpeech(words, text, seeded(2)),
        };
        let ms = 0;
        line.clock = () => ms;
        examiner.settle(mood('waiting'), eye);
        const turns = new Map<string, Quaternion>();
        const hands = { leftHand: at('leftHand'), rightHand: at('rightHand') };
        const speeds = { leftHand: 0, rightHand: 0 };
        for (const [name, seconds] of [
            ['speaking', 6],
            ['writing', 5],
            ['listening', 8],
            ['thinking', 2],
            ['speaking', 6],
        ] as const) {
            ms = 0;
            const cue: Cue = {
                mood: name,
                line: name === 'speaking' ? line : undefined,
            };
            for (let t = 0; t < seconds; t += step) {
                ms += step * 1000;
                examiner.update(step, cue, eye);
                for (const [bone, node] of bones) {
                    const before = turns.get(bone);
                    // Less than 6 degrees in one frame, for every bone.
                    if (before)
                        expect(
                            before.angleTo(node.quaternion),
                            bone,
                        ).toBeLessThan(0.105);
                    turns.set(bone, node.quaternion.clone());
                }
                for (const hand of ['leftHand', 'rightHand'] as const) {
                    const speed = at(hand).distanceTo(hands[hand]) / step;
                    // A calm person moves a hand at less than 1.5 metres a second,
                    expect(speed).toBeLessThan(1.5);
                    // and never starts or stops in one frame.
                    if (turns.size && t > 0.1)
                        expect(Math.abs(speed - speeds[hand])).toBeLessThan(
                            0.35,
                        );
                    speeds[hand] = speed;
                    hands[hand] = at(hand);
                }
            }
        }
    });

    it('nods when the learner pauses, not while they speak', () => {
        const { examiner, bones } = seated();
        const pitch = () => {
            const neck = bones.get('neck')!.rotation.x;
            return neck + bones.get('head')!.rotation.x;
        };
        let loud = 0.5;
        const cue: Cue = { mood: 'listening', learner: () => loud };
        const range = (seconds: number) => {
            let [low, high] = [Infinity, -Infinity];
            for (let t = 0; t < seconds; t += step) {
                examiner.update(step, cue, new Vector3(0, 1.24, 1.72));
                low = Math.min(low, pitch());
                high = Math.max(high, pitch());
            }
            return high - low;
        };
        // The random numbers keep the eyes on the learner for this long.
        range(2.2);
        const speaking = range(0.6);
        loud = 0;
        expect(range(1)).toBeGreaterThan(speaking + 0.04);
    });

    it('keeps still for who asked for less motion, but the lips move', () => {
        const { examiner, bones, face } = seated(true);
        const line = {
            clock: () => 200,
            visemes: [[2, 0]] as const,
            plan: planSpeech([['Hello', 0, 400]], 'Hello.'),
        };
        for (let i = 0; i < 4; i++)
            examiner.settle({ mood: 'speaking', line }, eye);
        const pose = () =>
            [...bones.values()].map((bone) => bone.quaternion.toArray());
        const before = pose();
        for (let t = 0; t < 4; t += step)
            examiner.update(step, { mood: 'speaking', line }, eye);
        const after = pose();
        before.forEach((turn, i) =>
            turn.forEach((value, j) =>
                expect(after[i][j]).toBeCloseTo(value, 2),
            ),
        );
        expect(face.viseme_aa).toBeGreaterThan(0.7);
    });

    it('blinks', () => {
        const { examiner, face } = seated();
        let blinks = 0;
        let closed = false;
        for (let t = 0; t < 60; t += step) {
            examiner.update(step, mood('waiting'), eye);
            if (face.blink > 0.9 && !closed) blinks++;
            if (face.blink > 0.9) closed = true;
            else if (face.blink < 0.1) closed = false;
        }
        expect(blinks).toBeGreaterThan(9);
        expect(blinks).toBeLessThan(35);
    });
});

describe('gestures', () => {
    it.each(Object.keys(gestures) as GestureName[])(
        '%s begins and ends where the hands wait',
        (name) => {
            for (const rest of Object.values(rests)) {
                expect(handsAt(name, rest, 0)).toEqual(rest);
                const end = handsAt(name, rest, gestures[name].length);
                for (const side of ['left', 'right'] as const)
                    for (const [key, value] of Object.entries(rest[side]))
                        expect(end[side][key as 'up']).toBeCloseTo(value, 6);
            }
        },
    );
});
