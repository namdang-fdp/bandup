import * as THREE from 'three';

/** Writing on a board. The font must be loaded first: a sign is drawn once. */
export function signTexture(
    text: string,
    ratio: number,
    family: string,
    background: string,
    color: string,
) {
    const canvas = document.createElement('canvas');
    canvas.height = 256;
    canvas.width = Math.round(canvas.height * ratio);
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = background;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = color;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    let size = canvas.height * 0.78;
    pen.font = `800 ${size}px ${family}`;
    size *= Math.min(1, (canvas.width * 0.9) / pen.measureText(text).width);
    pen.font = `800 ${size}px ${family}`;
    pen.fillText(text, canvas.width / 2, canvas.height / 2 + size * 0.08);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
}
