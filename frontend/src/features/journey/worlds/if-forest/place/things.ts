/** Things that Bu carries or that lie around, in more than one chapter. */
import { ConeGeometry, TorusGeometry } from 'three';
import { ball, make } from '../../../street/engine/models';

export const buildLantern = () =>
    make((b) => {
        b.cyl(0.15, 0.15, 0.05, '#3a2430', 0, 0, 0, { sides: 10 });
        b.cyl(0.13, 0.13, 0.26, '#ffdf7a', 0, 0.05, 0, { sides: 10 });
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            b.box(
                0.025,
                0.27,
                0.025,
                '#3a2430',
                Math.sin(a) * 0.14,
                0.04,
                Math.cos(a) * 0.14,
            );
        }
        b.add(new ConeGeometry(0.2, 0.14, 10), '#c9584c', {
            pos: [0, 0.38, 0],
        });
        b.add(new TorusGeometry(0.08, 0.014, 5, 14), '#3a2430', {
            pos: [0, 0.5, 0],
        });
    });
export const buildRope = () =>
    make((b) => {
        for (let i = 0; i < 5; i++)
            b.add(
                new TorusGeometry(0.24 - (i % 2) * 0.03, 0.05, 7, 20),
                i % 2 ? '#e0b878' : '#cfa463',
                {
                    pos: [0, 0.06 + i * 0.075, 0],
                    rot: [Math.PI / 2, 0, 0],
                },
            );
        b.tube(
            [
                [0.22, 0.4, 0],
                [0.36, 0.3, 0.12],
                [0.42, 0.04, 0.2],
            ],
            0.045,
            '#e0b878',
        );
    });
export const buildJar = () =>
    make((b) => {
        b.cyl(0.16, 0.17, 0.26, '#f0a02e', 0, 0, 0, { sides: 16 });
        b.cyl(0.19, 0.19, 0.07, '#fbe9cf', 0, 0.26, 0, { sides: 16 });
        b.add(new TorusGeometry(0.17, 0.02, 5, 18), '#d6578c', {
            pos: [0, 0.255, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.17, 0.13, 0.02, '#fffaf7', 0, 0.06, 0.165);
        b.add(ball(0.03, 8), '#fbd452', {
            pos: [0, 0.13, 0.18],
            scale: [1.4, 1, 0.4],
        });
    });
export const buildBucket = () =>
    make((b) => {
        b.cyl(0.26, 0.19, 0.36, '#8fa3c4', 0, 0, 0, { sides: 16 });
        b.cyl(0.24, 0.24, 0.03, '#e6c98a', 0, 0.33, 0, { sides: 16 });
        b.add(new TorusGeometry(0.255, 0.02, 5, 20), '#6b7a99', {
            pos: [0, 0.36, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        b.add(new TorusGeometry(0.25, 0.014, 5, 16, Math.PI), '#3a2430', {
            pos: [0, 0.36, 0],
            rot: [-0.9, 0, 0],
        });
    });
export const buildTorch = () =>
    make((b) => {
        b.cyl(0.05, 0.05, 0.22, '#4f8f95', 0, 0, 0, {
            rot: [0, 0, Math.PI / 2],
        });
        b.cyl(0.08, 0.055, 0.09, '#fbd452', 0.15, 0.065, 0, {
            rot: [0, 0, -Math.PI / 2],
        });
    });
export const buildGlasses = () =>
    make((b) => {
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.075, 0.014, 6, 18), '#7d3a3f', {
                pos: [side * 0.095, 0.03, 0],
                rot: [-1.1, 0, 0],
            });
        b.box(0.05, 0.015, 0.015, '#7d3a3f', 0, 0.03, 0);
    });
export const buildFan = () =>
    make((b) => {
        b.cyl(0.17, 0.17, 0.02, '#e79ab4', 0, 0.01, 0, { sides: 18 });
        b.cyl(0.1, 0.1, 0.025, '#fff4e6', 0, 0.012, 0, { sides: 18 });
        b.box(0.03, 0.02, 0.22, '#b87a52', 0, 0.01, 0.25);
    });
export const buildMap = () =>
    make((b) => {
        for (let i = 0; i < 4; i++)
            b.box(
                0.13,
                0.012,
                0.32,
                i % 2 ? '#f3e3b8' : '#e9d39c',
                i * 0.125 - 0.19,
                0.02,
                0,
                {
                    rot: [0, 0, i % 2 ? 0.16 : -0.16],
                },
            );
        b.box(0.3, 0.005, 0.02, '#ba4374', 0, 0.045, 0.03, {
            rot: [0, 0.5, 0],
        });
    });
export const buildLetter = () =>
    make((b) => {
        b.box(0.24, 0.3, 0.012, '#fffaf7', 0, 0, 0);
        for (let i = 0; i < 6; i++)
            b.box(
                0.17 - (i % 3) * 0.03,
                0.008,
                0.004,
                '#8f7f95',
                -0.01,
                0.05 + i * 0.038,
                0.009,
            );
    });
