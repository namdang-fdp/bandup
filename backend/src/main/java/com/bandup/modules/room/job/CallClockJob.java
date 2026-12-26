package com.bandup.modules.room.job;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.modules.room.policy.CallPolicy;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.CallExitService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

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
    RoomSwitchPolicy switches;
    CallPolicy policy;

    @PostConstruct
    void start() {
        if (!switches.calling()) return;
        // Pages could not report while this process was away; the media went on without it.
        var fair = Instant.now().plus(policy.silence());
        scheduler.every(
                policy.sweep(),
                () -> {
                    var now = Instant.now();
                    if (now.isAfter(fair)) exits.leaveSilent(now);
                    exits.cut();
                    budget.soften();
                });
        scheduler.every(policy.meter(), () -> budget.meter(Instant.now()));
        scheduler.every(policy.measure(), () -> budget.measure(Instant.now()));
    }
}
