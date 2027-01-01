/** What the stage shows, whoever draws it: the WebGL scene, or plain pictures without it. */
import type { World } from '../worlds/world';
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
          island: World['island'];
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
