package com.bandup.modules.room.job;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.AlleyWalkService;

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
    AlleyPolicy policy;

    @PostConstruct
    void start() {
        scheduler.every(policy.sweep(), () -> alleys.sweep(Instant.now()));
        scheduler.every(policy.tick(), walks::tick);
    }
}
