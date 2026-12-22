package com.bandup.modules.practice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.practice.job.FixtureTaskJob;
import com.bandup.modules.practice.service.FixtureTaskService;

import org.jobrunr.scheduling.JobScheduler;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

/**
 * Acceptance 3: the job wrote its result, then failed before JobRunr recorded success. The retry
 * runs again but the conditional update finds nothing PENDING, so the effect happens once.
 */
class JobIdempotencyTest {

    static ConfigurableApplicationContext app;
    static JdbcTemplate jdbc;

    @BeforeAll
    static void start() throws Exception {
        PostgresTestBase.freshDatabase("events_idempotency");
        app = FixtureApp.start("events_idempotency");
        jdbc = app.getBean(JdbcTemplate.class);
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @AfterEach
    void reset() {
        FixtureTaskJob.FAIL_AFTER_WRITE.set(false);
    }

    @Test
    void retryAfterTheResultWasWrittenHasNoSecondEffect() {
        FixtureTaskJob.FAIL_AFTER_WRITE.set(true);
        UUID id = app.getBean(FixtureTaskService.class).request("ok");

        await().atMost(Duration.ofSeconds(60))
                .until(() ->
                        "SUCCEEDED"
                                .equals(
                                        jdbc.queryForObject(
                                                "SELECT state FROM platform.jobrunr_jobs WHERE id = ?",
                                                String.class,
                                                JobIds.stable(FixtureTaskJob.KIND, id)
                                                        .toString())));
        assertThat(task(id))
                .containsEntry("status", "DONE")
                .containsEntry("attempts", 2)
                .containsEntry("effects", 1);
    }

    @Test
    void aFreshJobForFinishedWorkChangesNothing() {
        UUID id = app.getBean(FixtureTaskService.class).request("ok");
        await().atMost(Duration.ofSeconds(30)).until(() -> "DONE".equals(task(id).get("status")));

        // A job ID the stable-ID layer cannot dedupe, e.g. after JobRunr purged the old job.
        app.getBean(JobScheduler.class)
                .<FixtureTaskJob>enqueue(UUID.randomUUID(), job -> job.run(id));

        await().atMost(Duration.ofSeconds(30)).until(() -> task(id).get("attempts").equals(2));
        assertThat(task(id)).containsEntry("status", "DONE").containsEntry("effects", 1);
    }

    private static Map<String, Object> task(UUID id) {
        return jdbc.queryForMap(
                "SELECT status, attempts, effects FROM practice.fixture_task WHERE id = ?", id);
    }
}
