import * as THREE from 'three';

// Two tones only: lit or shaded, nothing between.
export const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0, 0, 255, 255, 255, 255, 255]), 10, 1, THREE.RedFormat);
ramp.needsUpdate = true;
export const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
export const glow = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, emissive: '#ffd27a', emissiveIntensity: 0 });
export const flat = new THREE.MeshBasicMaterial({ vertexColors: true });
export const pool = new THREE.MeshBasicMaterial({ color: '#ffb84d', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
export const star = new THREE.PointsMaterial({ color: '#fff4e6', size: 3, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
