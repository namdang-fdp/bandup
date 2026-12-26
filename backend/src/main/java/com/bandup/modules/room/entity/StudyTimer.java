package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.TimerMode;
import com.bandup.modules.room.enumType.TimerPhase;
import com.bandup.modules.room.enumType.TimerStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * The clock of a room, or of a learner who studies alone. It stores when the phase ends and not how
 * much is left, so nothing has to run for it to be right: whoever reads it calls {@link #advance}
 * first. Lock the row before changing it.
 */
@Entity
@Table(schema = "room", name = "study_timer")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StudyTimer {
    /**
     * Something that matters to whoever counts minutes.
     *
     * @param focusing whether minutes count from here on
     * @param over whether the whole round of phases ended
     */
    public record Shift(Instant at, boolean focusing, boolean over) {}

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    /** Exactly one of the two is set. */
    private UUID roomId;

    private UUID userId;

    @Enumerated(EnumType.STRING)
    private TimerMode mode = TimerMode.POMODORO;

    @Enumerated(EnumType.STRING)
    private TimerStatus status = TimerStatus.IDLE;

    @Enumerated(EnumType.STRING)
    private TimerPhase phase = TimerPhase.FOCUS;

    private int round = 1;

    /** Length of this phase. New settings do not change a phase that has begun. */
    private int phaseSeconds;

    /** What ran before the last pause. */
    private long elapsedMillis;

    private Instant runningSince;

    /** Only while a Pomodoro runs; the sweep looks for it. */
    private Instant endsAt;

    private int focusMinutes = 25;
    private int shortBreakMinutes = 5;
    private int longBreakMinutes = 15;
    private int rounds = 4;

    /** Whether guests may use the buttons too. */
    @Setter private boolean guestsControl;

    /** Counts every change, so two people who press at once do not skip two phases. */
    private int version;

    public static StudyTimer ofRoom(UUID roomId) {
        var timer = new StudyTimer();
        timer.roomId = roomId;
        timer.phaseSeconds = timer.focusMinutes * 60;
        return timer;
    }

    public static StudyTimer ofLearner(UUID userId) {
        var timer = new StudyTimer();
        timer.userId = userId;
        timer.phaseSeconds = timer.focusMinutes * 60;
        return timer;
    }

    public boolean isRunning() {
        return status == TimerStatus.RUNNING;
    }

    public boolean isFocusing() {
        return isRunning() && phase == TimerPhase.FOCUS;
    }

    public boolean isIdle() {
        return status == TimerStatus.IDLE;
    }

    /** Changing the mode of a running clock would leave its phase without a meaning. */
    public void configure(
            TimerMode mode, int focusMinutes, int shortBreak, int longBreak, int rounds) {
        this.focusMinutes = focusMinutes;
        shortBreakMinutes = shortBreak;
        longBreakMinutes = longBreak;
        this.rounds = rounds;
        if (isIdle()) {
            this.mode = mode;
            phaseSeconds = focusMinutes * 60;
        }
        version++;
    }

    public List<Shift> start(Instant now) {
        if (!isIdle()) return List.of();
        enter(TimerPhase.FOCUS, 1);
        status = TimerStatus.RUNNING;
        run(now);
        version++;
        return List.of(new Shift(now, true, false));
    }

    public List<Shift> pause(Instant now) {
        if (!isRunning()) return List.of();
        boolean focusing = isFocusing();
        elapsedMillis += Duration.between(runningSince, now).toMillis();
        status = TimerStatus.PAUSED;
        runningSince = null;
        endsAt = null;
        version++;
        return focusing ? List.of(new Shift(now, false, false)) : List.of();
    }

    public List<Shift> resume(Instant now) {
        if (status != TimerStatus.PAUSED) return List.of();
        status = TimerStatus.RUNNING;
        run(now);
        version++;
        return isFocusing() ? List.of(new Shift(now, true, false)) : List.of();
    }

    /** A paused clock stays paused in the next phase. */
    public List<Shift> skip(Instant now) {
        if (isIdle() || mode == TimerMode.FREE) return List.of();
        return List.of(next(now));
    }

    public List<Shift> reset(Instant now) {
        if (isIdle()) return List.of();
        stop();
        return List.of(new Shift(now, false, true));
    }

    /** Catches up with every phase that ended meanwhile, each at the moment it really ended. */
    public List<Shift> advance(Instant now) {
        var shifts = new ArrayList<Shift>();
        while (endsAt != null && !endsAt.isAfter(now)) shifts.add(next(endsAt));
        return shifts;
    }

    private Shift next(Instant at) {
        if (phase == TimerPhase.LONG_BREAK) {
            stop();
            return new Shift(at, false, true);
        }
        if (phase == TimerPhase.SHORT_BREAK) enter(TimerPhase.FOCUS, round + 1);
        else enter(round < rounds ? TimerPhase.SHORT_BREAK : TimerPhase.LONG_BREAK, round);
        if (isRunning()) run(at);
        version++;
        return new Shift(at, isFocusing(), false);
    }

    private void enter(TimerPhase next, int nextRound) {
        phase = next;
        round = nextRound;
        elapsedMillis = 0;
        phaseSeconds =
                60
                        * switch (next) {
                            case FOCUS -> focusMinutes;
                            case SHORT_BREAK -> shortBreakMinutes;
                            case LONG_BREAK -> longBreakMinutes;
                        };
    }

    private void run(Instant from) {
        runningSince = from;
        endsAt =
                mode == TimerMode.FREE
                        ? null
                        : from.plusSeconds(phaseSeconds).minusMillis(elapsedMillis);
    }

    private void stop() {
        enter(TimerPhase.FOCUS, 1);
        status = TimerStatus.IDLE;
        runningSince = null;
        endsAt = null;
        version++;
    }
}
