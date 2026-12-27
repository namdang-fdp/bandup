import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import { MathUtils, Matrix4, type Object3D, Quaternion, Vector3 } from 'three';
import type { HandPose } from './gestures';

type Side = 'left' | 'right';
const { degToRad } = MathUtils;
const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);

/** The turn that takes one pair of directions to another. The second one only has to be close. */
function frame(along: Vector3, across: Vector3) {
    const x = along.clone().normalize();
    const y = across.clone().addScaledVector(x, -across.dot(x)).normalize();
    return new Matrix4().makeBasis(x, y, x.clone().cross(y));
}
const turnOf = ([a, b]: [Vector3, Vector3], [c, d]: [Vector3, Vector3]) =>
    new Quaternion().setFromRotationMatrix(
        frame(c, d).multiply(frame(a, b).transpose()),
    );

/**
 * One arm of the examiner, who looks along +z, so the left arm points to +x at rest. It is solved
 * from nothing in each frame: nothing can add up over a long session.
 */
export function createArm(vrm: VRM, side: Side) {
    const out = side === 'left' ? 1 : -1;
    const bone = (name: string) =>
        vrm.humanoid.getNormalizedBoneNode(
            `${side}${name}` as VRMHumanBoneName,
        );
    const [upper, lower, hand] = ['UpperArm', 'LowerArm', 'Hand'].map(bone);
    if (!upper || !lower || !hand) return null;
    const at = (node: Object3D) => node.getWorldPosition(new Vector3());
    const upperLength = at(upper).distanceTo(at(lower));
    const lowerLength = at(lower).distanceTo(at(hand));

    // At rest the palm looks down, and the elbow bends forward around the vertical axis.
    const rest = new Vector3(out, 0, 0);
    const hinge = new Vector3(0, -out, 0);
    const palm = new Vector3(0, -1, 0);

    const fingers = (['Index', 'Middle', 'Ring', 'Little'] as const).map(
        (name, index) => ({
            index,
            joints: ['Proximal', 'Intermediate', 'Distal'].map((joint) =>
                bone(name + joint),
            ),
        }),
    );
    const thumb = ['Metacarpal', 'Proximal', 'Distal'].map((joint) =>
        bone(`Thumb${joint}`),
    );

    /** Sets the turn of a bone in the world. Its parent has to be up to date. */
    function face(node: Object3D, turn: Quaternion) {
        node.quaternion
            .copy(node.parent!.getWorldQuaternion(new Quaternion()).invert())
            .multiply(turn);
        node.updateWorldMatrix(false, false);
    }

    return {
        /** Compared with an arm of average length: the poses are written for that one. */
        reach: (upperLength + lowerLength) / 0.5,
        shoulder: () => at(upper),
        /** Puts the wrist at a place in the world and turns the hand. */
        solve(wrist: Vector3, { turn, tilt, roll, curl, spread }: HandPose) {
            const shoulder = at(upper);
            const line = wrist.clone().sub(shoulder);
            const distance = MathUtils.clamp(
                line.length(),
                Math.abs(upperLength - lowerLength) + 0.01,
                (upperLength + lowerLength) * 0.995,
            );
            line.normalize();
            // An elbow hangs down and a little outwards, unless the hand is high.
            const pole = new Vector3(0.55 * out, -1, -0.25);
            pole.addScaledVector(line, -pole.dot(line)).normalize();
            const along =
                (distance ** 2 + upperLength ** 2 - lowerLength ** 2) /
                (2 * distance);
            const height = Math.sqrt(
                Math.max(0, upperLength ** 2 - along ** 2),
            );
            const elbow = shoulder
                .clone()
                .addScaledVector(line, along)
                .addScaledVector(pole, height);
            const end = shoulder.clone().addScaledVector(line, distance);
            const first = elbow.clone().sub(shoulder).normalize();
            const second = end.sub(elbow).normalize();
            const axis = first.clone().cross(second).normalize();
            face(upper, turnOf([rest, hinge], [first, axis]));

            // Where the fingers point and the palm looks.
            const pointing = AHEAD.clone()
                .applyAxisAngle(UP, degToRad(-turn * out))
                .addScaledVector(UP, Math.tan(degToRad(tilt)))
                .normalize();
            const down = UP.clone().negate();
            down.addScaledVector(pointing, -down.dot(pointing)).normalize();
            const looking = down.applyAxisAngle(
                pointing,
                degToRad(-roll * out),
            );
            const grip = turnOf([rest, palm], [pointing, looking]);

            // The forearm takes half of the twist, or the wrist would look like a wrung cloth.
            const straight = turnOf([rest, hinge], [second, axis]);
            const twist = straight.clone().invert().multiply(grip);
            const about = 2 * Math.atan2(twist.x * out, twist.w);
            const half = MathUtils.euclideanModulo(
                about + Math.PI,
                Math.PI * 2,
            );
            straight.multiply(
                new Quaternion().setFromAxisAngle(rest, (half - Math.PI) * 0.5),
            );
            face(lower, straight);
            face(hand, grip);

            for (const { index, joints } of fingers) {
                // The little finger closes most.
                const bend = curl * (0.86 + index * 0.1);
                const [near, middle, far] = joints;
                near?.rotation.set(
                    0,
                    degToRad((1.5 - index) * 7 * spread * -out),
                    degToRad(-62 * bend * out),
                );
                middle?.rotation.set(0, 0, degToRad(-74 * bend * out));
                far?.rotation.set(0, 0, degToRad(-42 * bend * out));
            }
            const [root, near, far] = thumb;
            root?.rotation.set(
                degToRad(12 + 16 * curl),
                degToRad((-6 + 20 * curl) * out),
                0,
            );
            near?.rotation.set(0, degToRad(18 * curl * out), 0);
            far?.rotation.set(0, degToRad(26 * curl * out), 0);
        },
    };
}
export type Arm = NonNullable<ReturnType<typeof createArm>>;
