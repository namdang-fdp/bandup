import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 7;
export const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + ((seed - 1) / 2147483646) * (b - a);
};
export const pick = (list) => list[Math.floor(rnd(0, list.length))];

let nextId = 1;
export const newId = () => (nextId = (nextId % 2000) + 1);

// One slow bend over the whole street, so nothing is ruler-straight but touching parts stay together.
export function warp(v) {
  const { x, y, z } = v;
  v.x += 0.07 * Math.sin(y * 0.9 + z * 0.5) + 0.03 * Math.sin(y * 2.3 + x);
  v.y += 0.045 * Math.sin(x * 0.8 + z * 0.7) * Math.min(1, y);
  v.z += 0.06 * Math.sin(y * 0.8 + x * 0.6);
  return v;
}

// Every part goes into one merged mesh: the street costs a couple of draw calls.
export class Batch {
  parts = [];
  stack = [new THREE.Matrix4()];

  constructor({ bend = true } = {}) {
    this.bend = bend;
  }

  at(x, y, z, ry, build) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.stack.push(this.stack.at(-1).clone().multiply(m));
    build();
    this.stack.pop();
  }

  add(geometry, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], id = newId() } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
        new THREE.Vector3(...scale),
      ),
    );
    g.applyMatrix4(this.stack.at(-1));
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (this.bend) warp(v);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    const c = new THREE.Color(color);
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(p.count).fill(id), 1));
    (this.glow && color === this.glow.color ? this.glow.parts : this.parts).push(g);
    return id;
  }

  box(w, h, d, color, x, y, z, o = {}) {
    const s = (n) => Math.max(1, Math.round(n / 1.2));
    return this.add(new THREE.BoxGeometry(w, h, d, s(w), s(h), s(d)), color, { ...o, pos: [x, y + h / 2, z] });
  }

  cyl(top, bottom, h, color, x, y, z, o = {}) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, o.sides ?? 14), color, { ...o, pos: [x, y + h / 2, z] });
  }

  blob(r, color, x, y, z, o = {}) {
    const g = mergeVertices(new THREE.IcosahedronGeometry(r, r > 0.5 ? 6 : 3).deleteAttribute('uv').deleteAttribute('normal'));
    const p = g.attributes.position;
    const k = rnd(0, 50);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = v.clone().divideScalar(r);
      const bump = Math.sin(n.x * 5 + k) * Math.sin(n.y * 5 + k * 2) * Math.sin(n.z * 5 + k * 3);
      v.multiplyScalar(1 + 0.16 * bump);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return this.add(g, color, { ...o, pos: [x, y, z] });
  }

  tube(points, r, color, o = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, 20, r, 6), color, o);
  }

  build(parts = this.parts) {
    return parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry(); // a small scene may have no lit glass
  }
}
