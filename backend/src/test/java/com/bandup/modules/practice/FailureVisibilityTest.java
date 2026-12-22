package com.bandup.modules.practice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.job.PublicationResubmitJob;
import com.bandup.modules.practice.event.listener.FixtureTaskListener;
import com.bandup.modules.practice.job.FixtureTaskJob;
import com.bandup.modules.practice.service.FixtureTaskService;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

/**
 * Acceptance 4: permanent failures stay visible. A data error is recorded with its reason, an
 * exhausted job is FAILED and logged at ERROR, and a publication whose listener keeps failing is
 * retried a bounded number of times and then kept as FAILED rather than lost.
 */
@ExtendWith(OutputCaptureExtension.class)
class FailureVisibilityTest {

    static ConfigurableApplicationContext app;
    static JdbcTemplate jdbc;

    @BeforeAll
    static void start() throws Exception {
        PostgresTestBase.freshDatabase("events_failure");
        app = FixtureApp.start("events_failure", "bandup.events.resubmit.min-age=PT0S");
        jdbc = app.getBean(JdbcTemplate.class);
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @AfterEach
    void reset() {
        FixtureTaskListener.ALWAYS_FAIL.set(false);
    }

    @Test
    void dataErrorIsRecordedWithItsReasonAndNotRetried() throws Exception {
        UUID id = app.getBean(FixtureTaskService.class).request("invalid");

        await().atMost(Duration.ofSeconds(30)).until(() -> "SUCCEEDED".equals(jobState(id)));
        Thread.sleep(2_000); // a retry would bump attempts
        assertThat(task(id))
                .containsEntry("status", "FAILED")
                .containsEntry("reason", "invalid input")
                .containsEntry("attempts", 1);
    }

    @Test
    void exhaustedJobIsFailedAndLoggedAtError(CapturedOutput output) {
        UUID id = app.getBean(FixtureTaskService.class).request("unavailable");
        String jobId = JobIds.stable(FixtureTaskJob.KIND, id).toString();

        await().atMost(Duration.ofSeconds(90)).until(() -> "FAILED".equals(jobState(id)));
        assertThat(task(id)).containsEntry("status", "PENDING").containsEntry("attempts", 3);
        assertThat(output.getAll())
                .containsPattern("ERROR .*Job\\(id=" + jobId + ".*processing failed");
    }

    @Test
    void failingPublicationIsResubmittedThenKeptAsFailed() throws Exception {
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM platform.jobrunr_recurring_jobs"
                                        + " WHERE id = 'platform.resubmit-event-publications'",
                                Integer.class))
                .isEqualTo(1);

        FixtureTaskListener.ALWAYS_FAIL.set(true);
        UUID id = app.getBean(FixtureTaskService.class).request("ok");
        await().atMost(Duration.ofSeconds(10))
                .until(() -> "FAILED".equals(publication().get("status")));

        var resubmit = app.getBean(PublicationResubmitJob.class);
        for (int attempt = attempts(); attempt < 5; attempt = attempts()) {
            int before = attempt;
            resubmit.resubmit();
            await().atMost(Duration.ofSeconds(10))
                    .until(() ->
                            attempts() > before && "FAILED".equals(publication().get("status")));
        }

        // At the limit: even with the listener fixed, the job leaves it for an operator.
        FixtureTaskListener.ALWAYS_FAIL.set(false);
        resubmit.resubmit();
        Thread.sleep(1_000);
        assertThat(publication())
                .containsEntry("status", "FAILED")
                .containsEntry("completion_attempts", 5);
        assertThat(task(id)).containsEntry("status", "PENDING");
    }

    private static Map<String, Object> publication() {
        return jdbc.queryForMap(
                "SELECT status, completion_attempts FROM platform.event_publication");
    }

    private static int attempts() {
        return ((Number) publication().get("completion_attempts")).intValue();
    }

    private static String jobState(UUID taskId) {
        return jdbc
                .queryForList(
                        "SELECT state FROM platform.jobrunr_jobs WHERE id = ?",
                        String.class,
                        JobIds.stable(FixtureTaskJob.KIND, taskId).toString())
                .stream()
                .findFirst()
                .orElse(null);
    }

    private static Map<String, Object> task(UUID id) {
        return jdbc.queryForMap(
                "SELECT status, reason, attempts FROM practice.fixture_task WHERE id = ?", id);
    }
}
