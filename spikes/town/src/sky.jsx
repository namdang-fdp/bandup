import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { flat, glow, pool, star } from './materials.js';
import { CAFE_Z } from './cafe.js';
import { setDark } from './sound.js';

// amb/sun are light colours, a/s their strength, lamp is how lit the windows and bulbs are.
export const MOODS = {
  morning: { label: 'Sáng', sky: '#f9d3de', amb: '#d9c4ea', a: 0.66, sun: '#f2ffd0', s: 0.62, at: [9, 15, 11], lamp: 0, paint: '#ffffff' },
  noon: { label: 'Trưa', sky: '#a6dbe6', amb: '#bcd0f2', a: 0.66, sun: '#fff3cf', s: 0.66, at: [4, 19, 7], lamp: 0, paint: '#ffffff' },
  dusk: { label: 'Chiều tà', sky: '#ffb98a', amb: '#b79be0', a: 0.62, sun: '#ffc27a', s: 0.8, at: [15, 7.5, 9], lamp: 0.45, paint: '#ffe2c4' },
  night: { label: 'Tối', sky: '#3a3566', amb: '#a99fdc', a: 0.58, sun: '#9db4ff', s: 0.24, at: [8, 14, 12], lamp: 1, paint: '#a9a6dc' },
};

export const moodNow = (h = new Date().getHours()) => (h < 5 || h >= 19 ? 'night' : h < 10 ? 'morning' : h < 16 ? 'noon' : 'dusk');

const LAMP = new THREE.Color('#ffd9b0'), warm = new THREE.Color(), at = new THREE.Vector3();

// Warm light spilled on the ground: [x, z, radius x, radius z]
const POOLS = [[-2.6, -3.3, 1.9, 1], [3.95, -3.2, 1.9, 1], [7.15, -3.2, 1.2, 0.8], [-4.6, 2.6, 1, 1.7], [-1.8, 0.4, 2.3, 1.7]];

export function Sky({ mood, place }) {
  const { scene, gl } = useThree();
  const amb = useRef(), sun = useRef();
  const m = useMemo(() => Object.fromEntries(Object.entries(MOODS).map(([k, v]) => [k, { ...v, sky: new THREE.Color(v.sky), amb: new THREE.Color(v.amb), sun: new THREE.Color(v.sun), paint: new THREE.Color(v.paint), at: new THREE.Vector3(...v.at) }])), []);
  const first = useRef(true), left = useRef(0);
  const stars = useMemo(() => {
    const p = [];
    for (let i = 0; i < 260; i++) {
      const a = i * 2.39996, y = 6 + ((i * 37) % 100) * 0.4;
      p.push(Math.cos(a) * 55, y, Math.sin(a) * 55);
    }
    return new Float32Array(p);
  }, []);

  useEffect(() => { left.current = 3; setDark(mood === 'night'); }, [mood]);
  // Shadows only cover where you are. Indoors the lamps are on and shade is warmer and lighter.
  useLayoutEffect(() => {
    sun.current.target.position.set(0, 0, place === 'cafe' ? CAFE_Z : 0);
    sun.current.target.updateMatrixWorld();
    first.current = true;
    left.current = 3;
  }, [place]);

  useFrame((_, dt) => {
    if (left.current <= 0) return;
    left.current -= dt;
    const inside = place === 'cafe', to = m[mood], k = first.current || left.current <= 0 ? 1 : 1 - Math.exp(-3 * dt);
    first.current = false;
    scene.background.lerp(to.sky, k);
    amb.current.color.lerp(inside ? warm.copy(to.amb).lerp(LAMP, 0.6) : to.amb, k);
    amb.current.intensity += ((inside ? 0.82 : to.a) * Math.PI - amb.current.intensity) * k;
    sun.current.color.lerp(to.sun, k);
    sun.current.intensity += (to.s * Math.PI - sun.current.intensity) * k;
    sun.current.position.lerp(at.copy(to.at).setZ(to.at.z + sun.current.target.position.z), k);
    flat.color.lerp(to.paint, k);
    glow.emissiveIntensity += ((inside ? 1 : to.lamp) * 0.85 - glow.emissiveIntensity) * k;
    pool.opacity += (to.lamp * 0.3 - pool.opacity) * k;
    star.opacity += ((mood === 'night' ? 1 : 0) - star.opacity) * k;
    gl.shadowMap.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={['#f9d3de']} />
      <ambientLight ref={amb} />
      <directionalLight
        ref={sun} castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-13} shadow-camera-right={13} shadow-camera-top={13} shadow-camera-bottom={-13} shadow-camera-far={45}
      />
      {POOLS.map(([x, z, rx, rz], i) => (
        <mesh key={i} material={pool} position={[x, 0.145, z]} rotation-x={-Math.PI / 2} scale={[rx, rz, 1]} layers={1}><circleGeometry args={[1, 40]} /></mesh>
      ))}
      <points material={star} layers={1}><bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry></points>
    </>
  );
}
