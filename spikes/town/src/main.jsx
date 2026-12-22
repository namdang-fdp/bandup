import '@fontsource-variable/baloo-2';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Batch } from './batch.js';
import { buildCafe, CAFE_Z, fanBlades, WALLS } from './cafe.js';
import { createInk } from './ink.js';
import { flat, glow, ramp, toon } from './materials.js';
import { dayOf, hasNews, loadMemory, saveMemory } from './maggie.js';
import { Maggie } from './neighbour.jsx';
import { Player } from './player.jsx';
import { buildSurprise, buildTarp } from './site.js';
import { MOODS, moodNow, Sky } from './sky.jsx';
import { bell, startSound, toggleMute } from './sound.js';
import { Talk } from './talk.jsx';
import { buildTown, C } from './town.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function Ink() {
  const { gl, scene, camera } = useThree();
  const ink = useMemo(createInk, []);
  useEffect(() => {
    return () => ink.dispose();
  }, [ink]);
  useFrame(() => ink.render(gl, scene, camera), 1);
  return null;
}

function Signs({ list }) {
  return list.map((s, i) => (
    <mesh key={i} geometry={s.geometry} receiveShadow>
      <meshToonMaterial map={s.map} gradientMap={ramp} />
    </mesh>
  ));
}

// Casts the café's shadows even while one of its walls is hidden. Layer 1 keeps it out of the ink pass.
const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function Cafe() {
  const cafe = useMemo(buildCafe, []);
  const sides = useRef({});
  useFrame(({ camera }) => {
    for (const side in WALLS) sides.current[side].visible = !WALLS[side](camera.position);
  });
  return (
    <>
      <mesh geometry={cafe.solid} material={shadowOnly} castShadow layers={1} />
      {Object.keys(WALLS).map((side) => (
        <group key={side} ref={(g) => { if (g) sides.current[side] = g; }}>
          <mesh geometry={cafe.inked[side]} material={toon} receiveShadow />
          <mesh geometry={cafe.glow[side]} material={glow} />
          <mesh geometry={cafe.ticks[side]} material={flat} layers={1} />
        </group>
      ))}
      <Signs list={cafe.signs} />
    </>
  );
}

// ?day=1 previews tomorrow. Previews never save, so they cannot spoil the real one.
const skip = Number(new URLSearchParams(location.search).get('day')) || 0;
const today = dayOf(new Date()) + skip;
const keep = (m) => { if (!skip) saveMemory(m); };

function startMemory() {
  const m = loadMemory();
  if (m.firstDay !== null) return m;
  const met = { ...m, firstDay: today - skip };
  keep(met);
  return met;
}

function Town({ build = buildTown }) {
  const town = useMemo(build, [build]);
  return (
    <>
      <mesh geometry={town.inked} material={toon} castShadow receiveShadow />
      <mesh geometry={town.glow} material={glow} />
      <mesh geometry={town.ticks} material={flat} layers={1} />
      <Signs list={town.signs} />
    </>
  );
}

function Fan() {
  const fan = useRef();
  const geometry = useMemo(fanBlades, []);
  useFrame((_, dt) => { if (!still) fan.current.rotation.y += dt * 1.7; });
  return <mesh ref={fan} geometry={geometry} material={toon} position={[-0.6, 2.75, CAFE_Z + 0.3]} />;
}

function Clouds() {
  const group = useRef();
  const clouds = useMemo(
    () => [[-7, 8.5, -11, 1.2], [6.5, 10, -12, 1.4], [-13, 6.5, 4, 1]].map(([x, y, z, s]) => {
      const b = new Batch();
      const id = 2001 + Math.abs(x);
      for (const [dx, dy, r] of [[-1.1, 0, 0.6], [-0.3, 0.3, 0.85], [0.6, 0.15, 0.7], [1.3, -0.05, 0.45]]) b.blob(r, C.paper, dx, dy, 0, { id, scale: [1.2, 0.8, 0.7] });
      return { geometry: b.build(), position: [x, y, z], scale: s };
    }),
    [],
  );
  useFrame(({ clock }) => {
    if (!still) group.current.children.forEach((c, i) => (c.position.x = clouds[i].position[0] + Math.sin(clock.elapsedTime * 0.06 + i * 2) * 1.6));
  });
  return <group ref={group}>{clouds.map((c, i) => <mesh key={i} {...c} material={toon} />)}</group>;
}

function Petals() {
  const mesh = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const N = 26;
  const place = (time) => {
    for (let i = 0; i < N; i++) {
      const k = (time * 0.045 + i / N) % 1, a = i * 2.4;
      dummy.position.set(-4.2 + k * (3 + (i % 5)) + Math.sin(time * 0.8 + a) * 0.25, 4.6 * (1 - k) + 0.05, -3.9 + k * (1 + (i % 4)) + Math.cos(time * 0.6 + a) * 0.25);
      dummy.rotation.set(time + a, time * 0.7 + a, a);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  };
  useEffect(() => place(3), []);
  useFrame(({ clock }) => { if (!still) place(clock.elapsedTime + 3); });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} layers={1} frustumCulled={false}>
      <circleGeometry args={[0.07, 5]} />
      <meshBasicMaterial color={C.pink} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function App() {
  const [mood, setMood] = useState(moodNow);
  const [quiet, setQuiet] = useState(false);
  const [place, setPlace] = useState('street');
  const [prompt, setPrompt] = useState(null);
  const [locked, setLocked] = useState(false);
  const [wipe, setWipe] = useState(false);
  const [memory, setMemory] = useState(startMemory);
  const [person, setPerson] = useState(null);
  const you = useRef(), bubble = useRef(), speaking = useRef(false);
  const siteOpen = today > memory.firstDay;
  // Browsers refuse to lock again for about a second after Esc; the next click works
  const lock = () => document.querySelector('canvas').requestPointerLock()?.catch?.(() => {});
  const go = (to) => {
    if (wipe) return;
    bell();
    setWipe(true);
    setTimeout(() => setPlace(to), 380);
    setTimeout(() => setWipe(false), 620);
  };
  const meet = (who) => { document.exitPointerLock?.(); setPerson(who); };
  const leave = useCallback(() => { setPerson(null); lock(); }, []);
  const mute = () => setQuiet(toggleMute());
  useEffect(() => {
    const change = () => setLocked(!!document.pointerLockElement);
    const key = (e) => {
      if (e.target.closest?.('form')) return; // typing, not pressing keys
      const k = Object.keys(MOODS)[Number(e.code.replace('Digit', '')) - 1];
      if (k) setMood(k);
      if (e.code === 'KeyM' && !e.repeat) mute();
    };
    document.addEventListener('pointerlockchange', change);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerlockchange', change); window.removeEventListener('keydown', key); };
  }, []);
  useEffect(() => {
    const wake = () => startSound();
    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    return () => { window.removeEventListener('keydown', wake); window.removeEventListener('pointerdown', wake); };
  }, []);
  // Hand focus back to the street, or Space would press the button again instead of jumping
  const press = (fn) => (e) => { fn(); e.currentTarget.blur(); };
  return (
    <>
      <Canvas flat shadows={{ type: THREE.PCFShadowMap }} dpr={[1.25, 1.5]} gl={{ antialias: false }} camera={{ fov: 42, near: 0.2, far: 90 }} onClick={() => { if (!person) lock(); }}>
        <Sky mood={mood} place={place} />
        <Town />
        <Town build={siteOpen ? buildSurprise : buildTarp} />
        <Maggie you={you} bubble={bubble} speaking={speaking} talking={!!person} news={hasNews(memory, today)} />
        <Cafe />
        <Fan />
        <Clouds />
        <Petals />
        <Player place={place} person={person} siteOpen={siteOpen} you={you} onPrompt={setPrompt} onDoor={go} onTalk={meet} />
        <Ink />
      </Canvas>
      <nav aria-label="Bầu trời">
        {Object.entries(MOODS).map(([k, m]) => (
          <button key={k} aria-pressed={k === mood} style={{ '--c': m.sky, '--t': k === 'night' ? C.cream : C.ink }} onClick={press(() => setMood(k))}>{m.label}</button>
        ))}
        <button aria-pressed={quiet} style={{ '--c': C.cream, '--t': C.ink }} onClick={press(mute)}>{quiet ? 'Bật tiếng' : 'Tắt tiếng'}</button>
      </nav>
      <div className={wipe ? 'wipe on' : 'wipe'} />
      {prompt && !wipe && !person && <output><b>E</b> {prompt}</output>}
      {person && <Talk memory={memory} today={today} bubble={bubble} speaking={speaking} onClose={leave} onRemember={(m) => { setMemory(m); keep(m); }} />}
      {!locked && !person && <button className="enter" onClick={press(lock)}>Bấm để đi lượn</button>}
      {!person && <p className="keys"><b>WASD</b> đi <b>Chuột</b> nhìn <b>Shift</b> chạy <b>Space</b> nhảy <b>1–4</b> đổi trời <b>M</b> tiếng <b>Esc</b> thả chuột</p>}
    </>
  );
}

// Sign textures are drawn once, so the font (with Vietnamese glyphs) must be ready first.
await document.fonts.load('800 64px "Baloo 2 Variable"', 'Ngõ Bậc cà phê');
createRoot(document.getElementById('root')).render(<App />);
