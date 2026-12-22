import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Batch, newId } from './batch.js';
import { buildBody, HIP, MAGGIE, SHOULDER } from './body.js';
import { toon } from './materials.js';
import { C } from './palette.js';
import { maggie } from './walk.js';

const SIZE = 1.13, FLOOR = 0.13;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// `you` is the player's group; `bubble` is the speech bubble's DOM node, kept above her head.
export function Maggie({ you, bubble, talking, speaking, news }) {
  const geo = useMemo(() => buildBody(MAGGIE), []);
  const dots = useMemo(() => {
    const b = new Batch({ bend: false });
    const id = newId();
    b.add(new THREE.SphereGeometry(0.2, 18, 12), C.paper, { scale: [1.25, 0.8, 0.45], id });
    b.add(new THREE.ConeGeometry(0.06, 0.14, 8), C.paper, { pos: [-0.08, -0.19, 0], rot: [0, 0, Math.PI - 0.4], id });
    for (const x of [-0.1, 0, 0.1]) b.add(new THREE.SphereGeometry(0.028, 10, 8), C.pink, { pos: [x, 0, 0.09] });
    return b.build();
  }, []);
  const root = useRef(), head = useRef(), wave = useRef(), hint = useRef();
  const s = useRef({ turn: 0, waved: -9, close: false }).current;
  const p = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock, camera, size }, raw) => {
    const t = clock.elapsedTime, k = 1 - Math.exp(-6 * Math.min(raw, 0.05));
    const dx = you.current.position.x - maggie.x, dz = you.current.position.z - maggie.z, d = Math.hypot(dx, dz);
    const want = d < 4 ? wrap(Math.atan2(dx, dz)) : 0;
    s.turn += wrap(want - s.turn) * k;
    root.current.rotation.y = s.turn * 0.55;
    head.current.rotation.set(speaking.current ? Math.sin(t * 13) * 0.05 : 0, s.turn * 0.45, Math.sin(t * 0.9) * 0.03);
    root.current.scale.set(SIZE, SIZE * (1 + Math.sin(t * 2) * 0.01), SIZE);
    // She waves once when you come near, and again only after you have wandered off
    if (d < 3.4 && !s.close) { s.close = true; s.waved = t; }
    if (d > 6) s.close = false;
    const w = t - s.waved;
    wave.current.rotation.z = w < 1.9 && !talking ? 2.5 + Math.sin(w * 11) * 0.35 : 0.2;
    wave.current.rotation.x = speaking.current ? -0.5 + Math.sin(t * 5) * 0.2 : 0;

    hint.current.visible = news && !talking;
    hint.current.position.y = FLOOR + 1.86 + Math.sin(t * 2.4) * 0.03;
    hint.current.quaternion.copy(camera.quaternion);

    if (bubble.current) {
      p.set(maggie.x, FLOOR + 1.62, maggie.z).project(camera);
      const half = bubble.current.offsetWidth / 2 + 12;
      const x = THREE.MathUtils.clamp(((p.x + 1) / 2) * size.width, half, size.width - half);
      const y = Math.max(((1 - p.y) / 2) * size.height, bubble.current.offsetHeight + 76);
      bubble.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
  });

  return (
    <>
      <group ref={root} position={[maggie.x, FLOOR, maggie.z]}>
        <mesh geometry={geo.torso} material={toon} receiveShadow />
        <group ref={head} position={[0, 0.84, 0]}><mesh geometry={geo.head} material={toon} receiveShadow /></group>
        {[-1, 1].map((k) => <mesh key={k} geometry={geo.leg} material={toon} position={[k * 0.095, HIP, 0]} />)}
        <group position={[-0.19, SHOULDER, 0]} rotation={[-0.95, 0, 0.12]}>
          <mesh geometry={geo.arm} material={toon} />
          <mesh geometry={geo.book} material={toon} />
        </group>
        <group ref={wave} position={[0.19, SHOULDER, 0]}><mesh geometry={geo.arm} material={toon} /></group>
      </group>
      <mesh ref={hint} geometry={dots} material={toon} position={[maggie.x + 0.1, 2, maggie.z]} />
    </>
  );
}
