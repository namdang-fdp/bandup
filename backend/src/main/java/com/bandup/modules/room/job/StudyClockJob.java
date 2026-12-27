package com.bandup.modules.room.job;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.modules.room.policy.RoomPolicy;
import com.bandup.modules.room.service.FocusService;
import com.bandup.modules.room.service.PlanService;
import com.bandup.modules.room.service.RoomService;
import com.bandup.modules.room.service.TimerService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/**
 * Looks for ended phases every second, too often for JobRunr. Everything is in the database, so the
 * first look after a restart catches up. It also runs while rooms are switched off, so that what
 * was going on then comes to an end.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class StudyClockJob {
    private static final Duration TICK = Duration.ofSeconds(1);

    RealtimeScheduler scheduler;
    TimerService timers;
    FocusService focus;
    RoomService rooms;
    PlanService plans;
    RoomPolicy policy;

    @PostConstruct
    void start() {
        scheduler.every(TICK, () -> timers.tick(Instant.now()));
        scheduler.every(
                policy.sweep(),
                () -> {
                    var now = Instant.now();
                    rooms.notePresence(now);
                    // Sessions first: they end when their learner was last seen, not now.
                    focus.sweep(now);
                    timers.stopForgotten(now);
                    plans.tick(now);
                });
    }
}
