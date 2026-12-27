import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import {
    VRMLookAtExpressionApplier,
    type VRMExpressionManager,
} from '@pixiv/three-vrm';
import { MathUtils, Object3D, Vector3 } from 'three';
import {
    bodyAt,
    gestures,
    handsAt,
    rests,
    type GestureName,
    type HandPose,
    type RestName,
} from './gestures';
import { createArm, type Arm } from './limbs';
import { mouthAt, visemeNames, type Viseme, type Weights } from './lips';
import { approach, clamp, drift, ease, plateau, pulse, Spring } from './maths';
import { silentPlan, speechAt, type SpeechPlan } from './speech';

const { degToRad, radToDeg } = MathUtils;

/** What the examiner does now. */
export type Mood =
    | 'waiting'
    | 'speaking'
    | 'listening'
    /** The learner is getting ready: the examiner looks away and writes. */
    | 'writing'
    /** Between an answer and the next question. */
    | 'thinking';

export type Cue = {
    mood: Mood;
    /** The line that is spoken now. */
    line?: {
        /** Milliseconds since it began. */
        clock: () => number;
        visemes: readonly Viseme[];
        plan: SpeechPlan;
        /** How far the mouth is open when no visemes came with the voice, 0 to 1. */
        loudness?: () => number;
    };
    /** How loud the learner is, 0 to 1. */
    learner?: () => number;
};

export type Seat = {
    /** The hips of whoever sits here. */
    hips: Vector3;
    /** The middle of the edge of the table. */
    desk: Vector3;
    /** The marking sheet. */
    paper: Vector3;
};

/** Seconds. */
const BLINK = 0.19;
/** Degrees at which the eyes of these faces are turned as far as they go. */
const EYE_RANGE = 30;

const FACE = [
    'mouthSmile',
    'browInnerUp',
    'browOuterUpLeft',
    'browOuterUpRight',
    'browDownLeft',
    'browDownRight',
    'cheekSquintLeft',
    'cheekSquintRight',
    'eyeSquintLeft',
    'eyeSquintRight',
    'jawOpen',
] as const;
type Channel = (typeof FACE)[number];

/** Faces for the moods. A trace is enough: more looks like a mask. */
const EXPRESSIONS: Record<Mood, Partial<Record<Channel, number>>> = {
    waiting: { mouthSmile: 0.2, cheekSquintLeft: 0.08, cheekSquintRight: 0.08 },
    speaking: { mouthSmile: 0.1, browInnerUp: 0.05 },
    listening: {
        mouthSmile: 0.13,
        browInnerUp: 0.09,
        eyeSquintLeft: 0.05,
        eyeSquintRight: 0.05,
    },
    writing: { mouthSmile: 0.05, browInnerUp: 0.03 },
    thinking: { mouthSmile: 0.06, browDownLeft: 0.12, browDownRight: 0.09 },
};

type Springs<T> = { [Key in keyof T]: Spring };
const springs = <T extends Record<string, number>>(values: T) =>
    Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, new Spring(value)]),
    ) as Springs<T>;

/**
 * Brings one examiner to life. Every frame builds the whole pose again from a few numbers that move
 * softly, so gestures can begin, end and cross at any moment without a jump.
 */
export class Examiner {
    private time = 0;
    private readonly arms: Partial<Record<'left' | 'right', Arm | null>>;
    private readonly gaze = new Object3D();
    private readonly eyes: VRMExpressionManager | undefined;

    private readonly hands = {
        left: springs(rests.folded.left),
        right: springs(rests.folded.right),
    };
    private rest: RestName = 'folded';
    private restSince = 0;
    private gesture: { name: GestureName; since: number } | null = null;
    private told = new Set<number>();
    private line: Cue['line'];

    /** Degrees, and metres for the shoulders. */
    private readonly body = springs({
        lean: 3,
        turn: 0,
        tilt: 0,
        shoulders: 0,
    });
    private readonly head = springs({ pitch: 0, yaw: 0, roll: 0 });
    private readonly look = new Vector3();
    private lookAt: 'eyes' | 'paper' | 'aside' = 'eyes';
    private lookUntil = 0;
    private flick = new Vector3();
    private flickUntil = 0;

    private blinkAt = 2;
    private blinkAgain = false;
    private face: Record<string, number> = {};
    private lips: Weights = {};

    private nodAt = -9;
    private nodMuch = 1;
    /** Seconds that the learner has spoken, and has been quiet since. */
    private heard = 0;
    private quiet = 0;

    constructor(
        private readonly vrm: VRM,
        private readonly seat: Seat,
        private readonly still: boolean,
        private readonly random: () => number = Math.random,
    ) {
        vrm.humanoid.resetNormalizedPose();
        vrm.scene.position.set(0, 0, 0);
        vrm.scene.updateWorldMatrix(true, true);
        this.arms = {
            left: createArm(vrm, 'left'),
            right: createArm(vrm, 'right'),
        };
        this.eyes = vrm.expressionManager;
        if (vrm.lookAt) {
            vrm.lookAt.target = this.gaze;
            const applier = vrm.lookAt.applier;
            if (applier instanceof VRMLookAtExpressionApplier)
                for (const range of [
                    applier.rangeMapHorizontalInner,
                    applier.rangeMapHorizontalOuter,
                    applier.rangeMapVerticalDown,
                    applier.rangeMapVerticalUp,
                ]) {
                    range.inputMaxValue = EYE_RANGE;
                    range.outputScale = 1;
                }
        }
        const hips = this.bone('hips')!.getWorldPosition(new Vector3());
        vrm.scene.position.copy(seat.hips).sub(hips);
        this.sit();
    }

    /** Lets some time pass at once, so nobody unfolds in front of the learner. */
    settle(cue: Cue, eye: Vector3) {
        for (let step = 0; step < 40; step++) this.update(0.05, cue, eye);
    }

    /** Plays a gesture now, for example the hand that says hello. */
    play(name: GestureName) {
        if (!this.still) this.gesture = { name, since: this.time };
    }

    /** One friendly nod. */
    nod(much = 1) {
        if (this.time - this.nodAt < 1.2) return;
        this.nodAt = this.time;
        this.nodMuch = much;
    }

    /** `eye` is where the learner looks from. */
    update(seconds: number, cue: Cue, eye: Vector3) {
        const dt = Math.min(Math.max(seconds, 0), 0.1);
        this.time += dt;
        if (cue.line !== this.line) {
            this.line = cue.line;
            this.told.clear();
        }
        const ms = cue.line?.clock() ?? 0;
        const speech = speechAt(cue.line?.plan ?? silentPlan, ms);
        if (!this.still) {
            this.follow(cue, ms);
            this.listen(cue, dt);
        }
        const looking = this.watch(cue, dt, eye, speech.glance);
        this.pose(cue, dt, looking, speech);
        this.express(cue, dt, ms, speech.brow);
        this.vrm.update(dt);
    }

    private bone(name: VRMHumanBoneName) {
        return this.vrm.humanoid.getNormalizedBoneNode(name);
    }

    /** The legs do not move: the table hides them. */
    private sit() {
        for (const side of ['left', 'right'] as const) {
            const out = side === 'left' ? 1 : -1;
            this.bone(`${side}UpperLeg`)?.rotation.set(
                degToRad(-84),
                0,
                degToRad(7 * out),
            );
            this.bone(`${side}LowerLeg`)?.rotation.set(degToRad(80), 0, 0);
        }
    }

    /** Starts the gestures of the line at their words. */
    private follow({ mood, line }: Cue, ms: number) {
        if (mood === 'speaking' && line)
            for (const { at, name } of line.plan.gestures)
                if (ms >= at && ms < at + 500 && !this.told.has(at)) {
                    this.told.add(at);
                    this.gesture = { name, since: this.time };
                }
        if (
            this.gesture &&
            this.time - this.gesture.since > gestures[this.gesture.name].length
        )
            this.gesture = null;
        const wanted: RestName | null =
            mood === 'writing' || mood === 'thinking' ? 'writing' : null;
        if (wanted ? this.rest !== wanted : this.rest === 'writing') {
            this.rest = wanted ?? 'folded';
            this.restSince = this.time;
        }
        // Nobody keeps their hands in one place for minutes.
        if (!wanted && !this.gesture && this.time - this.restSince > 14) {
            this.restSince = this.time - this.random() * 6;
            this.rest = this.rest === 'folded' ? 'apart' : 'folded';
        }
    }

    /** People nod when the other one pauses, not while they are in the middle of a word. */
    private listen({ mood, learner }: Cue, dt: number) {
        if (mood !== 'listening' || !learner) {
            this.heard = this.quiet = 0;
            return;
        }
        if (learner() > 0.12) {
            this.heard += dt;
            this.quiet = 0;
            return;
        }
        this.quiet += dt;
        if (this.heard > 1.6 && this.quiet > 0.32) {
            this.nod(0.6 + this.random() * 0.5);
            this.heard = this.quiet = 0;
        }
    }

    /** Where the eyes rest. They jump, as eyes do, and the head follows more slowly. */
    private watch({ mood }: Cue, dt: number, eye: Vector3, glance: number) {
        if (this.time > this.lookUntil) {
            const chance = this.random();
            const before = this.lookAt;
            if (mood === 'writing')
                this.lookAt = chance < 0.8 ? 'paper' : 'eyes';
            else if (mood === 'thinking')
                this.lookAt = chance < 0.7 ? 'paper' : 'aside';
            else if (mood === 'listening')
                this.lookAt = chance < 0.86 ? 'eyes' : 'paper';
            else this.lookAt = chance < 0.92 ? 'eyes' : 'aside';
            const away = this.lookAt !== 'eyes' && mood !== 'writing';
            this.lookUntil =
                this.time +
                (away ? 0.7 : 2.4) +
                this.random() * (away ? 0.8 : 3);
            // A blink hides most large movements of the eyes.
            if (before !== this.lookAt && this.random() < 0.7)
                this.blinkAt = Math.min(this.blinkAt, this.time + 0.02);
        }
        if (this.time > this.flickUntil) {
            this.flickUntil = this.time + 0.5 + this.random() * 1.6;
            this.flick.set(this.random() - 0.5, this.random() - 0.5, 0);
        }
        const goal = eye.clone();
        // From one eye of the learner to the other.
        if (!this.still) goal.addScaledVector(this.flick, 0.07);
        if (!this.still && this.lookAt === 'paper') goal.copy(this.seat.paper);
        if (!this.still && this.lookAt === 'aside')
            goal.add(new Vector3(-0.75, 0.28, 0));
        goal.x += glance * 0.16;
        for (const axis of ['x', 'y', 'z'] as const)
            this.look[axis] = this.time
                ? approach(this.look[axis], goal[axis], 0.022, dt)
                : goal[axis];
        this.gaze.position.copy(this.look);
        this.gaze.updateMatrixWorld();
        return goal;
    }

    private pose(
        { mood }: Cue,
        dt: number,
        looking: Vector3,
        speech: ReturnType<typeof speechAt>,
    ) {
        const { time: t, body, head, still } = this;
        const lively = still ? 0 : 1;
        const active = this.gesture;
        const moving = active
            ? bodyAt(active.name, t - active.since)
            : { turn: 0, lean: 0 };
        const attentive = {
            waiting: 2,
            speaking: 4,
            listening: 7,
            writing: 10,
            thinking: 6,
        }[mood];
        const lean = body.lean.follow(
            attentive + moving.lean + drift(t * 0.35, 1) * 1.1 * lively,
            2.6,
            dt,
        );
        const turn = body.turn.follow(
            moving.turn + drift(t * 0.3, 2) * 1.6 * lively,
            3,
            dt,
        );
        const tilt = body.tilt.follow(
            drift(t * 0.26, 3) * 1.2 * lively,
            2.4,
            dt,
        );

        // Breathing in takes less time than breathing out.
        const phase = (t / 4.1) % 1;
        const breath =
            lively *
            (phase < 0.42
                ? Math.sin((phase / 0.42) * Math.PI - Math.PI / 2)
                : Math.cos(((phase - 0.42) / 0.58) * Math.PI));
        const set = (name: VRMHumanBoneName, x: number, y: number, z: number) =>
            this.bone(name)?.rotation.set(
                degToRad(x),
                degToRad(y),
                degToRad(z),
                'YXZ',
            );
        set('hips', -3 + lean * 0.3, turn * 0.25, tilt * 0.3);
        set('spine', 3 + lean * 0.34, turn * 0.25, tilt * 0.3);
        set('chest', lean * 0.26 - breath * 0.35, turn * 0.3, tilt * 0.25);
        set('upperChest', lean * 0.1 - breath * 0.55, turn * 0.2, tilt * 0.15);
        const lift = breath * 0.55 + body.shoulders.value;
        // These faces are made with raised arms. Arms on a table let the shoulders down.
        set('leftShoulder', 0, 0, lift - 7);
        set('rightShoulder', 0, 0, 7 - lift);

        // The head goes part of the way to what the eyes look at, and stays level above the body.
        const neck = this.bone('neck')!.getWorldPosition(new Vector3());
        const to = looking.clone().sub(neck);
        const yaw = radToDeg(Math.atan2(to.x, to.z));
        const pitch = -radToDeg(
            Math.atan2(to.y - 0.13, Math.hypot(to.x, to.z)),
        );
        const nodding =
            (pulse(t, this.nodAt, this.nodAt + 0.46) +
                0.55 * pulse(t, this.nodAt + 0.4, this.nodAt + 0.8)) *
            7.5 *
            this.nodMuch *
            lively;
        const aside = head.yaw.follow(clamp(yaw * 0.62, -32, 32), 11, dt);
        const down = head.pitch.follow(clamp(pitch * 0.66, -18, 30), 11, dt);
        const askew = head.roll.follow(
            (mood === 'listening' ? 2.6 : 0.6) * drift(t * 0.21, 5) * lively,
            2.6,
            dt,
        );
        const nod = nodding + speech.nod * 3.4 * lively;
        const x = down + nod + drift(t * 0.8, 6) * 0.7 * lively - lean;
        const y = aside + drift(t * 0.7, 7) * 0.9 * lively - turn;
        const z = askew + speech.side * 2 * lively - tilt;
        set('neck', x * 0.42, y * 0.42, z * 0.4);
        set('head', x * 0.58, y * 0.58, z * 0.6);

        this.moveHands(dt, speech.beat * lively, lively);
    }

    private moveHands(dt: number, beat: number, lively: number) {
        const { time: t, gesture, seat } = this;
        const rest = rests[this.rest];
        const goal = gesture
            ? handsAt(gesture.name, rest, t - gesture.since)
            : rest;
        this.bone('hips')!.updateWorldMatrix(true, true);
        let raised = 0;
        for (const side of ['left', 'right'] as const) {
            const arm = this.arms[side];
            if (!arm) continue;
            // From one rest to another at the pace of a person, along a gesture right behind it.
            const pose = { ...goal[side] };
            for (const key of Object.keys(pose) as (keyof HandPose)[])
                pose[key] = this.hands[side][key].follow(
                    pose[key],
                    gesture ? 13 : 7.5,
                    dt,
                );
            const out = side === 'left' ? 1 : -1;
            const free = clamp((pose.up - 0.05) / 0.05, 0, 1);
            const writing =
                this.rest === 'writing' &&
                side === 'right' &&
                !gesture &&
                !this.still;
            const wrist = new Vector3(
                seat.desk.x + pose.out * out * arm.reach,
                seat.desk.y +
                    pose.up -
                    beat * 0.022 * free +
                    drift(t * 0.9, side === 'left' ? 8 : 9) *
                        0.0035 *
                        free *
                        lively,
                seat.desk.z + pose.ahead,
            );
            if (writing) this.write(wrist);
            arm.solve(wrist, {
                ...pose,
                tilt: pose.tilt - beat * 9 * free,
                curl: pose.curl + drift(t * 0.5, out + 11) * 0.03 * lively,
            });
            raised += free * 0.9;
        }
        this.body.shoulders.follow(raised, 6, dt);
    }

    /** Small strokes along a line, then back to the start of the next one. */
    private write(wrist: Vector3) {
        const t = this.time;
        const line = (t * 0.36) % 1;
        const busy = plateau(line, 0.04, 0.74, 0.08, 0.08);
        const along =
            line < 0.76 ? line / 0.76 : 1 - ease((line - 0.76) / 0.24);
        // From the left to the right of the examiner.
        wrist.x += 0.022 - 0.045 * along;
        wrist.y += Math.sin(t * 17 + 1) * 0.0012 * busy + (1 - busy) * 0.004;
        wrist.z += Math.sin(t * 13) * 0.0028 * busy;
    }

    private express({ mood, line }: Cue, dt: number, ms: number, brow: number) {
        const { eyes, face, time: t } = this;
        if (!eyes) return;
        const goal: Record<string, number> = { ...EXPRESSIONS[mood] };
        const raised = brow * 0.42;
        goal.browInnerUp = (goal.browInnerUp ?? 0) + raised;
        goal.browOuterUpLeft = raised * 0.7;
        goal.browOuterUpRight = raised * 0.6;
        const nodding = pulse(t, this.nodAt, this.nodAt + 0.8);
        goal.mouthSmile = (goal.mouthSmile ?? 0) + nodding * 0.1;

        const target = line?.visemes.length ? mouthAt(line.visemes, ms) : {};
        const open =
            line && !line.visemes.length ? (line.loudness?.() ?? 0) : 0;
        goal.jawOpen = open * 0.4;
        for (const name of visemeNames) {
            const next = target[name] ?? 0;
            const value = approach(this.lips[name] ?? 0, next, 0.012, dt);
            this.lips[name] = value;
            eyes.setValue(name, value);
        }
        // A smile must not pull at lips that have to close.
        goal.mouthSmile *=
            1 -
            clamp((target.viseme_PP ?? 0) + (target.viseme_U ?? 0), 0, 1) * 0.8;
        for (const name of FACE) {
            face[name] = approach(
                face[name] ?? 0,
                goal[name] ?? 0,
                name === 'jawOpen' ? 0.02 : 0.11,
                dt,
            );
            eyes.setValue(name, clamp(face[name], 0, 1));
        }
        eyes.setValue('blink', this.blink());
    }

    private blink() {
        const since = this.time - this.blinkAt;
        if (since < 0) return 0;
        if (since > BLINK) {
            // Sometimes twice, otherwise after a few seconds.
            this.blinkAgain = !this.blinkAgain && this.random() < 0.12;
            this.blinkAt =
                this.time +
                (this.blinkAgain ? 0.09 : 1.8 + this.random() * 4.2);
            return 0;
        }
        // Lids fall faster than they rise.
        return since < 0.07
            ? MathUtils.smoothstep(since, 0, 0.07)
            : 1 - MathUtils.smoothstep(since, 0.085, BLINK);
    }

    /** The middle of the face, for the camera and the light. */
    faceAt(target: Vector3) {
        return this.bone('head')!
            .getWorldPosition(target)
            .add(new Vector3(0, 0.08, 0.06));
    }
}
