package com.bandup.modules.room.job;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.AlleyTurnService;
import com.bandup.modules.room.service.AlleyWalkService;
import com.bandup.modules.room.service.CallExitService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.time.Instant;

/** Empties and closes alleys, too often for JobRunr. It also runs while the alley is off. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyClockJob {
    RealtimeScheduler scheduler;
    AlleyService alleys;
    AlleyWalkService walks;
    CallExitService calls;
    AlleyTurnService turns;
    AlleyPolicy policy;

    @PostConstruct
    void start() {
        scheduler.every(policy.sweep(), () -> alleys.sweep(Instant.now()));
        scheduler.every(policy.tick(), walks::tick);
        scheduler.every(policy.listen(), calls::leaveBehind);
        scheduler.every(policy.turns(), turns::tick);
    }
}
