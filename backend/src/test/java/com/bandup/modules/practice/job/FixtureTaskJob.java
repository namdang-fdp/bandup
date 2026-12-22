package com.bandup.modules.practice.job;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Test fixture for the job contract: no transaction around the "remote" work, and the result is
 * written only while the task is still PENDING, so retries and duplicates have one effect.
 */
@TestComponent
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FixtureTaskJob {
    public static final String KIND = "practice.fixture-task";

    /** Throws once after the result is written, as if the process died before JobRunr knew. */
    public static final AtomicBoolean FAIL_AFTER_WRITE = new AtomicBoolean();

    JdbcTemplate jdbc;

    @Job(name = "Fixture task %0", retries = 2)
    public void run(UUID taskId) {
        jdbc.update(
                "UPDATE practice.fixture_task SET attempts = attempts + 1 WHERE id = ?", taskId);
        String input =
                jdbc.queryForObject(
                        "SELECT input FROM practice.fixture_task WHERE id = ?",
                        String.class,
                        taskId);
        switch (input) {
            case "invalid" -> {
                // Data error: record why and finish, a retry would fail the same way.
                jdbc.update(
                        "UPDATE practice.fixture_task SET status = 'FAILED', reason = 'invalid input'"
                                + " WHERE id = ? AND status = 'PENDING'",
                        taskId);
                return;
            }
            case "unavailable" -> throw new IllegalStateException("downstream unavailable");
            default ->
                    jdbc.update(
                            "UPDATE practice.fixture_task SET status = 'DONE', effects = effects + 1"
                                    + " WHERE id = ? AND status = 'PENDING'",
                            taskId);
        }
        if (FAIL_AFTER_WRITE.getAndSet(false)) {
            throw new IllegalStateException("crashed after the result was written");
        }
    }
}
