import type { ThreeElements } from '@react-three/fiber';

/** The shadow under whoever moves: the real ones are drawn only when the light changes. */
export function Disc(props: ThreeElements['mesh']) {
    return (
        <mesh rotation-x={-Math.PI / 2} layers={1} {...props}>
            <circleGeometry args={[0.27, 20]} />
            <meshBasicMaterial
                color="#4a3a72"
                transparent
                opacity={0.42}
                depthWrite={false}
            />
        </mesh>
    );
}
