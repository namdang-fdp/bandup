package com.bandup.modules.room.job;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.modules.room.policy.CallPolicy;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;

import org.springframework.stereotype.Component;

import java.time.Instant;

/** Empties forgotten seats and watches the caps, too often for JobRunr. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CallClockJob {
    RealtimeScheduler scheduler;
    CallExitService exits;
    CallBudgetService budget;
    VideoProvider video;
    CallPolicy policy;

    /** Pages could not report while no backend worked; the media went on without it. */
    @NonFinal volatile Instant fair = Instant.MAX;

    @PostConstruct
    void start() {
        // The keys come from the environment; whether calls are switched on can change any time.
        if (!video.available()) return;
        scheduler.first(() -> fair = Instant.now().plus(policy.silence()));
        scheduler.every(
                policy.sweep(),
                () -> {
                    var now = Instant.now();
                    if (now.isAfter(fair)) exits.leaveSilent(now);
                    exits.leaveClosed();
                    exits.cut();
                    budget.soften();
                });
        scheduler.every(policy.meter(), () -> budget.meter(Instant.now()));
        scheduler.every(policy.measure(), () -> budget.measure(Instant.now()));
    }
}
