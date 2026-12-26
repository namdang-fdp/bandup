package com.bandup.infrastructure.realtime;

import jakarta.annotation.PreDestroy;

import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Work that has to happen within a second, like the end of a break. It lives in this process and is
 * forgotten at a restart, so whoever uses it keeps the due time in the database. Work that may wait
 * belongs in a JobRunr job.
 */
@Slf4j
@Component
public class RealtimeScheduler {
    private final ScheduledExecutorService clock =
            Executors.newSingleThreadScheduledExecutor(
                    Thread.ofPlatform().daemon().name("realtime-clock").factory());

    public Future<?> at(Instant time, Runnable task) {
        long delay = Math.max(0, Duration.between(Instant.now(), time).toMillis());
        return clock.schedule(() -> run(task), delay, TimeUnit.MILLISECONDS);
    }

    public Future<?> every(Duration pause, Runnable task) {
        var busy = new AtomicBoolean();
        Runnable once =
                () -> {
                    // A slow round is not joined by the next one.
                    if (!busy.compareAndSet(false, true)) return;
                    try {
                        task.run();
                    } finally {
                        busy.set(false);
                    }
                };
        return clock.scheduleWithFixedDelay(
                () -> run(once), pause.toMillis(), pause.toMillis(), TimeUnit.MILLISECONDS);
    }

    /** The clock thread only starts tasks, so a slow one does not hold up the others. */
    private static void run(Runnable task) {
        Thread.startVirtualThread(() -> {
            try {
                task.run();
            } catch (RuntimeException e) {
                log.warn("Realtime task failed: {}", e.toString());
            }
        });
    }

    @PreDestroy
    void stop() {
        clock.shutdownNow();
    }
}
