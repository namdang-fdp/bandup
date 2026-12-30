package com.bandup.modules.practice.speaking.job;

import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.modules.practice.speaking.policy.SpeakingQueuePolicy;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;

import jakarta.annotation.PostConstruct;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Gives places away every second, too often for JobRunr. Everything is in the database, so the
 * first look after a restart goes on where the last one stopped.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingQueueClockJob {
    RealtimeScheduler scheduler;
    SpeakingQueueService queue;
    SpeakingRoomService room;
    SpeakingQueuePolicy policy;

    @PostConstruct
    void start() {
        // Whoever still waits joins again, and is absent until then.
        scheduler.first(() -> queue.forgetPresence(Instant.now()));
        scheduler.every(
                policy.tick(),
                () -> {
                    if (!queue.isEmpty()) room.moveQueue(Instant.now());
                });
    }
}
