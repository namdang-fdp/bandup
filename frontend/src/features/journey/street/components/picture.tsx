import type { Printed } from '../engine/pictures';

/** Paper, glass or a dial: only its colours, and no light falls on it. */
export const Picture = ({ of, z = 0 }: { of: Printed; z?: number }) => (
    <mesh geometry={of.shape} position-z={z} layers={1}>
        <meshBasicMaterial map={of.map} color="#f3e6f2" />
    </mesh>
);
