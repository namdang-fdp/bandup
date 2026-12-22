import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { buildBody, HIP, SHOULDER, YOU } from './body.js';
import { toon } from './materials.js';
import { footstep, meow, note, setIndoors } from './sound.js';
import { C } from './town.js';
import { clearDistance, collide, nearby, onPavement, places } from './walk.js';

const WALK = 1.9, RUN = 3.6;

const keys = new Set();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function Player({ place, person, siteOpen, you, onPrompt, onDoor, onTalk }) {
  const { camera, gl } = useThree();
  const geo = useMemo(() => buildBody(YOU), []);
  const root = you, rig = useRef(), head = useRef(), shadow = useRef(), heart = useRef();
  const use = useRef(() => {});
  const busy = useRef(false);
  busy.current = !!person;
  const legs = [useRef(), useRef()], arms = [useRef(), useRef()];
  const s = useRef({
    x: 0.2, z: 3.2, y: 0, seat: null, near: null, vy: 0, air: 0, speed: 0, face: Math.PI, stride: 0, step: 0, tile: -1, cat: -99,
    yaw: 0.12, pitch: 0.3, zoom: 5.4, dist: 5.4, look: new THREE.Vector3(0.2, 1.05, 3.2), dir: new THREE.Vector3(),
  }).current;
  if (import.meta.env.DEV) window.me = s;

  useEffect(() => {
    const el = gl.domElement;
    const down = (e) => {
      if (busy.current) return; // the keyboard belongs to the conversation
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (e.code === 'KeyE' && !e.repeat) use.current();
      keys.add(e.code);
    };
    const up = (e) => keys.delete(e.code);
    const clear = () => keys.clear();
    const move = (e) => {
      // Dragging still works when the browser refuses the lock
      if (document.pointerLockElement !== el && !(e.buttons & 1 && e.target === el)) return;
      // Some browsers report one huge jump right after locking
      const cap = (v) => THREE.MathUtils.clamp(v, -120, 120);
      s.yaw -= cap(e.movementX) * 0.0024;
      s.pitch = THREE.MathUtils.clamp(s.pitch + cap(e.movementY) * 0.002, -0.3, 1.2);
    };
    const wheel = (e) => { e.preventDefault(); s.zoom = THREE.MathUtils.clamp(s.zoom * (1 + Math.sign(e.deltaY) * 0.09), 2.2, 26); };
    const on = [[window, 'keydown', down], [window, 'keyup', up], [window, 'blur', clear], [document, 'mousemove', move], [el, 'wheel', wheel, { passive: false }]];
    on.forEach(([t, ...a]) => t.addEventListener(...a));
    return () => on.forEach(([t, ...a]) => t.removeEventListener(...a));
  }, [gl, s]);

  const stand = () => { s.seat = null; [s.x, s.z] = collide(place, s.x, s.z); };
  use.current = () => {
    if (s.seat) return stand();
    if (s.near?.person) return onTalk(s.near.person);
    if (s.near?.door) return onDoor(s.near.door.to);
    if (!s.near) return;
    s.seat = s.near.seat;
    [s.x, s.z, s.face] = s.seat;
    s.speed = 0;
  };

  // Walking up to someone: face each other, camera over your shoulder
  useLayoutEffect(() => {
    if (!person) return;
    keys.clear();
    const [x, z] = person.spot;
    Object.assign(s, { x, z, seat: null, speed: 0, face: Math.atan2(person.x - x, person.z - z), yaw: person.yaw, pitch: 0.06, zoom: 2.9 });
    return () => Object.assign(s, { zoom: 5.4, pitch: 0.28 });
  }, [person, s]);

  // Arriving somewhere: stand at its door, camera already in position
  const arrived = useRef(place);
  useLayoutEffect(() => {
    setIndoors(place === 'cafe');
    if (arrived.current === place) return;
    arrived.current = place;
    const { x, z, face, yaw } = places[place].arrive;
    Object.assign(s, { x, z, face, yaw, seat: null, speed: 0, pitch: 0.24, zoom: Math.min(s.zoom, 5.4), dist: 1 });
    s.look.set(x, 1.05, z);
  }, [place, s]);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05), ease = (k) => 1 - Math.exp(-k * dt);
    const has = (...c) => c.some((k) => keys.has(k));
    const fx = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    const fz = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    let going = fx || fz;
    if (going && s.seat) stand();
    const run = has('ShiftLeft', 'ShiftRight');
    s.speed += ((going ? (run ? RUN : WALK) : 0) - s.speed) * ease(going ? 9 : 13);

    if (going) {
      const want = Math.atan2(fx, fz) + s.yaw;
      s.face += wrap(want - s.face) * ease(11);
    }
    const [px, pz] = [s.x, s.z];
    if (!s.seat) [s.x, s.z] = collide(place, s.x + Math.sin(s.face) * s.speed * dt, s.z + Math.cos(s.face) * s.speed * dt);
    const moved = Math.hypot(s.x - px, s.z - pz);

    const kerb = onPavement(s.x, s.z);
    const ground = s.seat ? s.seat[3] - HIP + 0.05 : kerb ? 0.13 : 0;
    s.y += (ground - s.y) * ease(16);
    if (has('Space') && s.air === 0 && !s.seat) s.vy = 3.1;
    s.vy -= 9.8 * dt;
    s.air = Math.max(0, s.air + s.vy * dt);
    if (s.air === 0) { if (s.vy < -1.5) footstep(kerb, true); s.vy = 0; }

    // Feet follow real distance, so they never slide or march against a wall
    s.stride += moved * (run ? 4.6 : 6.2);
    if (s.air === 0 && moved > 0.001 && Math.floor(s.stride / Math.PI) !== s.step) footstep(kerb || place === 'cafe', run);
    s.step = Math.floor(s.stride / Math.PI);

    const pace = Math.min(1, moved / dt / WALK), swing = Math.sin(s.stride) * pace * (run ? 0.95 : 0.62);
    const t = clock.elapsedTime;
    root.current.position.set(s.x, s.y + s.air, s.z);
    root.current.rotation.y = s.face;
    rig.current.position.y = Math.abs(Math.cos(s.stride)) * 0.045 * pace;
    rig.current.rotation.x = pace * (run ? 0.16 : 0.05);
    rig.current.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * (1 - pace);
    legs[0].current.rotation.x = s.seat ? -1.35 : s.air ? 0.5 : swing;
    legs[1].current.rotation.x = s.seat ? -1.35 : s.air ? -0.4 : -swing;
    arms[0].current.rotation.set(s.seat ? -0.75 : s.air ? -1.2 : -swing * 0.9, 0, -0.16 - s.air);
    arms[1].current.rotation.set(s.seat ? -0.75 : s.air ? -1.2 : swing * 0.9, 0, 0.16 + s.air);
    head.current.rotation.set(0, Math.sin(t * 0.5) * 0.25 * (1 - pace), Math.sin(s.stride) * 0.04 * pace);
    shadow.current.visible = !s.seat;
    shadow.current.position.set(s.x, s.y + 0.018, s.z);

    const near = s.seat ? { label: 'đứng dậy' } : nearby(place, s.x, s.z, siteOpen);
    if (near?.label !== s.near?.label) onPrompt(near?.label ?? null);
    s.near = near;
    shadow.current.scale.setScalar(1 - Math.min(0.5, s.air));

    // Things to stumble on
    const tile = s.air === 0 && Math.abs(s.z - 3.8) < 0.65 ? Math.round((s.x + 2.3) / 0.62) : -1;
    if (tile !== s.tile && tile >= 0 && tile < 6) note(tile);
    s.tile = tile;
    if (Math.hypot(s.x + 4.75, s.z - 0.95) < 0.85 && t - s.cat > 8) { s.cat = t; meow(); }
    const h = (t - s.cat) / 2.2;
    heart.current.visible = h < 1;
    if (h < 1) { heart.current.position.set(-4.65, 0.75 + h * 0.5, 0.95); heart.current.quaternion.copy(camera.quaternion); heart.current.scale.setScalar(Math.min(1, h * 6) * Math.min(1, (1 - h) * 5)); }

    // Follow camera
    if (person) s.dir.set((s.x + person.x) / 2, 1.22, (s.z + person.z) / 2);
    else s.dir.set(s.x, s.y + 1.05 + s.air * 0.4, s.z);
    s.look.lerp(s.dir, ease(person ? 5 : 9));
    s.dir.set(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch));
    const room = clearDistance(place, s.look, s.dir, s.zoom);
    s.dist = room < s.dist ? room : s.dist + (room - s.dist) * ease(4);
    root.current.visible = s.dist > 0.95; // squeezed against a wall: look through your own eyes
    camera.position.copy(s.look).addScaledVector(s.dir, s.dist);
    camera.position.y = Math.max(0.22, camera.position.y);
    camera.lookAt(s.look);
  });

  const heartShape = useMemo(() => {
    const h = new THREE.Shape();
    h.moveTo(0, -0.12); h.bezierCurveTo(-0.24, 0.04, -0.12, 0.2, 0, 0.07); h.bezierCurveTo(0.12, 0.2, 0.24, 0.04, 0, -0.12);
    return h;
  }, []);

  return (
    <>
      <group ref={root}>
        <group ref={rig}>
          <mesh geometry={geo.torso} material={toon} receiveShadow />
          <group ref={head} position={[0, 0.84, 0]}><mesh geometry={geo.head} material={toon} receiveShadow /></group>
          {[-1, 1].map((k, i) => (
            <group key={k}>
              <group ref={legs[i]} position={[k * 0.095, HIP, 0]}><mesh geometry={geo.leg} material={toon} receiveShadow /></group>
              <group ref={arms[i]} position={[k * 0.19, SHOULDER, 0]}><mesh geometry={geo.arm} material={toon} receiveShadow /></group>
            </group>
          ))}
        </group>
      </group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} layers={1}>
        <circleGeometry args={[0.27, 20]} />
        <meshBasicMaterial color="#4a3a72" transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh ref={heart} visible={false} layers={1}>
        <shapeGeometry args={[heartShape]} />
        <meshBasicMaterial color={C.pink} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}
