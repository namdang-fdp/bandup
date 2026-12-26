import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { gooeyToast } from '@/components/ui/goey-toaster';
import type { Timer } from '../api/study';
import { getAmbience } from '../hooks/use-ambience';
import { useRoomTimer, useStudy } from '../hooks/use-timer';
import { useRoomPreferences } from '../stores/room-preferences';
import { isTest } from '../utils/activity';

/** Says on every page that a phase ended, with a bell if the learner wants one. */
export const PhaseChime = ({ roomId }: { roomId: string | null }) =>
    roomId ? <OfRoom roomId={roomId} /> : <Alone />;

function OfRoom({ roomId }: { roomId: string }) {
    useChime(useRoomTimer(roomId).data);
    return null;
}

function Alone() {
    useChime(useStudy().data?.timer);
    return null;
}

function useChime(timer?: Timer) {
    const t = useTranslations('room.clock');
    const last = useRef<Timer>(undefined);
    useEffect(() => {
        const before = last.current;
        last.current = timer;
        // Only a phase that ran out: whoever presses a button knows what happens.
        if (!timer || !before?.endsAt || before.version === timer.version)
            return;
        const ranOut = Date.parse(before.endsAt) <= Date.parse(timer.now);
        if (!ranOut || isTest(location.pathname)) return;
        const works = timer.status === 'RUNNING' && timer.phase === 'FOCUS';
        const key = timer.status === 'IDLE' ? 'over' : works ? 'focus' : 'rest';
        gooeyToast.success(t(`ended.${key}.title`), t(`ended.${key}.text`));
        if (useRoomPreferences.getState().chime) getAmbience().chime(works);
    }, [timer, t]);
}
