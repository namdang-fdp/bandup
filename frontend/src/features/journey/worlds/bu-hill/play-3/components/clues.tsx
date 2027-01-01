import { useState } from 'react';
import { useText } from '../../place/panels';
import { legs, paper, said } from '../data/talk';
import type { YardRun } from '../engine/run';
import { past } from '../logic/game';

/** What people said, and what Bu found out. */
export function Clues({ run }: { run: YardRun }) {
    const say = useText();
    const [{ ways, hasPaper, hasList, out }] = useState(() => ({
        ways: legs.filter(({ id }) => past(run.game, id)),
        hasPaper: run.game.read,
        hasList: run.game.searched.includes('list'),
        out: past(run.game, 'leave'),
    }));
    return (
        <>
            <h2 className="mb-3 text-2xl">
                {say({ en: 'The list', vi: 'Tờ danh sách' })}
            </h2>
            <p className="text-[17px] leading-snug">
                <span className="text-[#ba4374]">
                    {say({ en: 'Mr. Binh', vi: 'Bác Bình' })}:
                </span>{' '}
                <span lang="en">{said.folder.en}</span>{' '}
                {hasList && (
                    <span lang="vi" className="font-medium">
                        {said.folder.vi}
                    </span>
                )}
            </p>
            {hasPaper && (
                <p className="mt-2.5 text-[17px] leading-snug">
                    <span className="text-[#ba4374]">
                        {say({ en: 'On the door', vi: 'Trên cửa xe' })}:
                    </span>{' '}
                    <span lang="en">{paper.en}</span>{' '}
                    {out && (
                        <span lang="vi" className="font-medium">
                            {paper.vi}
                        </span>
                    )}
                </p>
            )}
            {hasList && (
                <p className="mt-2.5 text-[17px] leading-snug">
                    {say({
                        en: 'The list: Linh 7, Minh 3, Mrs. Sau 1, Bu 5. It is right.',
                        vi: 'Danh sách: Linh số 7, Minh số 3, bà Sáu số 1, Bu số 5. Ghi đúng hết.',
                    })}
                </p>
            )}
            {ways.length > 0 && (
                <>
                    <h3 className="mt-4 mb-1.5 text-lg">
                        {say({ en: 'Linh whispered', vi: 'Linh đã thì thầm' })}
                    </h3>
                    <ul className="grid gap-1.5 text-base leading-snug font-medium">
                        {ways.map(({ id, whisper }) => (
                            <li key={id}>
                                <span lang="en">{whisper.en}</span>{' '}
                                <span lang="vi">{whisper.vi}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </>
    );
}
