/** What the stage shows, whoever draws it: the WebGL scene, or plain pictures without it. */
import type { BuPose } from './bu';

export type StageActor = {
    key: string;
    image: string;
    /** Feet, in world pixels. */
    x: number;
    y: number;
    height: number;
    /** In shadow. */
    dim?: boolean;
    /** A number that grows makes the actor hop, or shake its head. */
    hop?: number;
    shake?: number;
};

export type StageScene =
    | {
          kind: 'level';
          background: string;
          actors: StageActor[];
          rain: boolean;
      }
    | {
          kind: 'island';
          /** So many houses have their lights on. */
          lit: number;
      };

/** Bu in one frame: where the feet are, how tall with ears, and what Bu does. */
export type StageBu = {
    x: number;
    y: number;
    height: number;
    pose: BuPose;
};

/** A window of a house on the island for each of the fourteen places. */
export const HOUSES: [number, number][] = [
    [252, 516],
    [361, 357],
    [421, 357],
    [470, 290],
    [619, 262],
    [640, 436],
    [770, 320],
    [788, 444],
    [849, 298],
    [897, 317],
    [932, 236],
    [980, 179],
    [1003, 420],
    [1054, 416],
];
