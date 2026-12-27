import type { Session } from '../api/speaking';

export type RoomCode = Session['room'];

/** The rooms that tools/rooms builds. */
export const rooms: { code: RoomCode; folder: string }[] = [
    { code: 'EXAM', folder: '/speaking/exam' },
    { code: 'LIBRARY', folder: '/speaking/library' },
    { code: 'CAFE', folder: '/speaking/cafe' },
];
export const folderOf = (code: RoomCode) =>
    (rooms.find((room) => room.code === code) ?? rooms[0]).folder;
