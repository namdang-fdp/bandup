package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.entity.StudyTimer;
import com.bandup.modules.room.entity.StudyTimer.Shift;
import com.bandup.modules.room.enumType.TimerMode;
import com.bandup.modules.room.enumType.TimerPhase;
import com.bandup.modules.room.enumType.TimerStatus;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** The clock alone, without a database: 25/5/15 with four rounds unless a test says otherwise. */
class StudyTimerTest {
    private static final Instant T = Instant.parse("2026-12-26T01:00:00Z");

    private final StudyTimer timer = StudyTimer.ofRoom(UUID.randomUUID());

    private static Instant at(double minutes) {
        return T.plusMillis((long) (minutes * 60_000));
    }

    private void is(TimerStatus status, TimerPhase phase, int round, Instant endsAt) {
        assertThat(timer.getStatus()).isEqualTo(status);
        assertThat(timer.getPhase()).isEqualTo(phase);
        assertThat(timer.getRound()).isEqualTo(round);
        assertThat(timer.getEndsAt()).isEqualTo(endsAt);
    }

    @Test
    void goesThroughFourRoundsAndStopsByItself() {
        assertThat(timer.start(T)).containsExactly(new Shift(T, true, false));
        is(TimerStatus.RUNNING, TimerPhase.FOCUS, 1, at(25));
        assertThat(timer.advance(at(24.9))).isEmpty();
        assertThat(timer.advance(at(25))).containsExactly(new Shift(at(25), false, false));
        is(TimerStatus.RUNNING, TimerPhase.SHORT_BREAK, 1, at(30));
        assertThat(timer.advance(at(30))).containsExactly(new Shift(at(30), true, false));
        is(TimerStatus.RUNNING, TimerPhase.FOCUS, 2, at(55));

        // 4 x 25 + 3 x 5 = 115, then the long break.
        timer.advance(at(115));
        is(TimerStatus.RUNNING, TimerPhase.LONG_BREAK, 4, at(130));
        assertThat(timer.advance(at(500))).containsExactly(new Shift(at(130), false, true));
        is(TimerStatus.IDLE, TimerPhase.FOCUS, 1, null);
    }

    @Test
    void catchesUpWithEveryPhaseItSleptThrough() {
        timer.start(T);
        assertThat(timer.advance(at(57)))
                .containsExactly(
                        new Shift(at(25), false, false),
                        new Shift(at(30), true, false),
                        new Shift(at(55), false, false));
        is(TimerStatus.RUNNING, TimerPhase.SHORT_BREAK, 2, at(60));
    }

    @Test
    void aPauseMovesTheEndAndStopsTheCounting() {
        timer.start(T);
        assertThat(timer.pause(at(10))).containsExactly(new Shift(at(10), false, false));
        assertThat(timer.advance(at(300))).isEmpty();
        is(TimerStatus.PAUSED, TimerPhase.FOCUS, 1, null);
        assertThat(timer.resume(at(40))).containsExactly(new Shift(at(40), true, false));
        is(TimerStatus.RUNNING, TimerPhase.FOCUS, 1, at(55));
        timer.pause(at(50));
        timer.resume(at(60));
        assertThat(timer.getEndsAt()).isEqualTo(at(65));
    }

    @Test
    void pausingABreakCountsForNobody() {
        timer.start(T);
        timer.advance(at(25));
        assertThat(timer.pause(at(26))).isEmpty();
        assertThat(timer.resume(at(27))).isEmpty();
    }

    @Test
    void skippingKeepsTheClockRunningOrPaused() {
        timer.start(T);
        assertThat(timer.skip(at(3))).containsExactly(new Shift(at(3), false, false));
        is(TimerStatus.RUNNING, TimerPhase.SHORT_BREAK, 1, at(8));
        timer.pause(at(4));
        assertThat(timer.skip(at(5))).containsExactly(new Shift(at(5), false, false));
        is(TimerStatus.PAUSED, TimerPhase.FOCUS, 2, null);
        assertThat(timer.getElapsedMillis()).isZero();
    }

    @Test
    void newLengthsWaitForTheNextPhase() {
        timer.start(T);
        timer.configure(TimerMode.POMODORO, 50, 10, 30, 1);
        assertThat(timer.getEndsAt()).isEqualTo(at(25));
        timer.advance(at(25));
        is(TimerStatus.RUNNING, TimerPhase.LONG_BREAK, 1, at(55));
        timer.reset(at(26));
        assertThat(timer.getPhaseSeconds()).isEqualTo(3000);
    }

    @Test
    void theModeOnlyChangesWhileNothingRuns() {
        timer.start(T);
        timer.configure(TimerMode.FREE, 25, 5, 15, 4);
        assertThat(timer.getMode()).isEqualTo(TimerMode.POMODORO);
        timer.reset(at(1));
        timer.configure(TimerMode.FREE, 25, 5, 15, 4);
        assertThat(timer.getMode()).isEqualTo(TimerMode.FREE);
    }

    @Test
    void freeModeCountsUpWithoutAnEnd() {
        timer.configure(TimerMode.FREE, 25, 5, 15, 4);
        timer.start(T);
        assertThat(timer.advance(at(999))).isEmpty();
        assertThat(timer.skip(at(10))).isEmpty();
        timer.pause(at(30));
        assertThat(timer.getElapsedMillis()).isEqualTo(30 * 60_000);
        assertThat(timer.reset(at(31))).containsExactly(new Shift(at(31), false, true));
    }

    @Test
    void buttonsThatDoNotFitChangeNothing() {
        assertThat(List.of(timer.pause(T), timer.resume(T), timer.skip(T), timer.reset(T)))
                .containsOnly(List.of());
        assertThat(timer.getVersion()).isZero();
        timer.start(T);
        assertThat(timer.start(at(1))).isEmpty();
        assertThat(timer.getVersion()).isEqualTo(1);
    }
}
