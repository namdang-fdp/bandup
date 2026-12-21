package com.bandup.modules.practice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.practice.event.listener.FixtureTaskListener;
import com.bandup.modules.practice.job.FixtureTaskJob;
import com.bandup.modules.practice.service.FixtureTaskService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.util.UUID;

/**
 * Acceptance 2: the process dies after the job was stored but before the publication completed. The
 * next start replays the publication; the replayed enqueue hits the same job ID and is skipped.
 */
class RestartRecoveryTest {

    private static final String DB = "events_restart";

    @AfterEach
    void reset() {
        FixtureTaskListener.CRASH_AFTER_ENQUEUE.set(false);
    }

    @Test
    void restartReplaysTheOutstandingPublicationWithoutDuplicates() throws Exception {
        PostgresTestBase.freshDatabase(DB);
        UUID id;

        // First run: no job server, and the listener dies right after enqueueing.
        try (ConfigurableApplicationContext first =
                FixtureApp.start(DB, "jobrunr.background-job-server.enabled=false")) {
            FixtureTaskListener.CRASH_AFTER_ENQUEUE.set(true);
            id = first.getBean(FixtureTaskService.class).request("ok");
            JdbcTemplate jdbc = first.getBean(JdbcTemplate.class);
            await().atMost(Duration.ofSeconds(10)).until(() -> jobs(jdbc) == 1);
            await().atMost(Duration.ofSeconds(10))
                    .until(() ->
                            jdbc.queryForObject(
                                            "SELECT count(*) FROM platform.event_publication"
                                                    + " WHERE completion_date IS NULL",
                                            Integer.class)
                                    == 1);
            // A killed process leaves the row mid-flight rather than FAILED; replay must cover it.
            jdbc.update("UPDATE platform.event_publication SET status = 'PROCESSING'");
        }
        FixtureTaskListener.CRASH_AFTER_ENQUEUE.set(false);

        // Second run on the same database: replay, skip the duplicate job, run it once.
        try (ConfigurableApplicationContext second = FixtureApp.start(DB)) {
            JdbcTemplate jdbc = second.getBean(JdbcTemplate.class);
            await().atMost(Duration.ofSeconds(30))
                    .until(() ->
                            "DONE".equals(status(jdbc, id))
                                    && count(jdbc, "platform.event_publication") == 0);
            assertThat(jobs(jdbc)).isEqualTo(1);
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT id FROM " + FixtureApp.FIXTURE_JOBS, String.class))
                    .isEqualTo(JobIds.stable(FixtureTaskJob.KIND, id).toString());
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT effects FROM practice.fixture_task WHERE id = ?",
                                    Integer.class,
                                    id))
                    .isEqualTo(1);
        }
    }

    private static int jobs(JdbcTemplate jdbc) {
        return count(jdbc, FixtureApp.FIXTURE_JOBS);
    }

    private static int count(JdbcTemplate jdbc, String table) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }

    private static String status(JdbcTemplate jdbc, UUID id) {
        return jdbc.queryForObject(
                "SELECT status FROM practice.fixture_task WHERE id = ?", String.class, id);
    }
}
