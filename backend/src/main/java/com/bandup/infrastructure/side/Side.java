package com.bandup.infrastructure.side;

import jakarta.annotation.PreDestroy;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Which side of the deployment this backend is, and whether the work in the background is its own
 * (ADR-009). A release starts the other side next to this one, and only one of them may run clocks
 * and jobs. Without a side there is only this backend, and it always works.
 */
@Slf4j
@Component
public class Side {
    /** Longer than a job server takes to stop. After that the other side counts as gone. */
    static final Duration PATIENCE = Duration.ofSeconds(30);

    private static final Duration LOOK = Duration.ofSeconds(1);

    private final String mine;
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final ScheduledExecutorService clock =
            Executors.newSingleThreadScheduledExecutor(
                    Thread.ofPlatform().daemon().name("side").factory());
    private volatile boolean working;

    Side(@Value("${bandup.side}") String mine, JdbcClient jdbc, ApplicationEventPublisher events) {
        if (!mine.matches("[ab]?"))
            throw new IllegalArgumentException("BANDUP_SIDE has to be a, b or empty");
        this.mine = mine;
        this.jdbc = jdbc;
        this.events = events;
    }

    /** The side that serves learners now. Null when there is only one backend. */
    public String serving() {
        return mine.isEmpty() ? null : row().serving();
    }

    public boolean working() {
        return working;
    }

    @EventListener(ApplicationReadyEvent.class)
    void start() {
        if (mine.isEmpty()) begin(true);
        else clock.scheduleWithFixedDelay(this::look, 0, LOOK.toMillis(), TimeUnit.MILLISECONDS);
    }

    @PreDestroy
    void stop() {
        // The row stays: after a restart it says that this side has unfinished work.
        clock.shutdownNow();
    }

    private void look() {
        try {
            var row = row();
            boolean asked = mine.equals(row.serving());
            if (working && !asked) end();
            else if (!working && asked && take(row.working())) begin(row.working() != null);
        } catch (RuntimeException e) {
            log.warn("The side was not looked up: {}", e.toString());
        }
    }

    /** False while the other side still works and has not had enough time to stop. */
    private boolean take(String before) {
        return jdbc.sql(
                                """
                                UPDATE platform.deployment SET working = :mine
                                WHERE serving = :mine AND working IS NOT DISTINCT FROM CAST(:before AS text)
                                  AND (working IS NULL OR working = :mine
                                    OR changed_at < now() - make_interval(secs => :patience))
                                """)
                        .param("mine", mine)
                        .param("before", before)
                        .param("patience", PATIENCE.toSeconds())
                        .update()
                == 1;
    }

    private void begin(boolean unfinished) {
        events.publishEvent(new WorkStarted(unfinished));
        working = true;
        if (!mine.isEmpty()) log.info("Side {} works now", mine);
    }

    private void end() {
        working = false;
        events.publishEvent(new WorkStopped());
        jdbc.sql("UPDATE platform.deployment SET working = NULL WHERE working = :mine")
                .param("mine", mine)
                .update();
        log.info("Side {} works no more", mine);
    }

    private Row row() {
        return jdbc.sql("SELECT serving, working FROM platform.deployment")
                .query(Row.class)
                .single();
    }

    record Row(String serving, String working) {}
}
