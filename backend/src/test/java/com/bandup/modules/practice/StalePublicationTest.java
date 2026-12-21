package com.bandup.modules.practice;

import static org.awaitility.Awaitility.await;

import com.bandup.database.PostgresTestBase;
import com.bandup.modules.practice.event.listener.FixtureTaskListener;
import com.bandup.modules.practice.service.FixtureTaskService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.util.UUID;

/**
 * Recovery without a restart: JobRunr runs the resubmit job on its own schedule, and a row stuck
 * mid-flight turns FAILED through staleness so that job picks it up.
 */
class StalePublicationTest {

    @AfterEach
    void reset() {
        FixtureTaskListener.ALWAYS_FAIL.set(false);
    }

    @Test
    void scheduledResubmitRecoversFailedAndStuckPublications() throws Exception {
        PostgresTestBase.freshDatabase("events_stale");
        try (ConfigurableApplicationContext app =
                FixtureApp.start(
                        "events_stale",
                        "bandup.events.resubmit.interval=PT5S",
                        "bandup.events.resubmit.min-age=PT0S",
                        "spring.modulith.events.staleness.processing=PT1S",
                        "spring.modulith.events.staleness.check-interval=PT1S")) {
            JdbcTemplate jdbc = app.getBean(JdbcTemplate.class);
            FixtureTaskListener.ALWAYS_FAIL.set(true);
            UUID id = app.getBean(FixtureTaskService.class).request("ok");

            // The recurring job retries on its own: attempts rise without calling the bean.
            await().atMost(Duration.ofSeconds(60)).until(() -> attempts(jdbc) >= 2);

            // Stuck mid-flight with a working listener: staleness fails it, the job retries it.
            FixtureTaskListener.ALWAYS_FAIL.set(false);
            jdbc.update("UPDATE platform.event_publication SET status = 'PROCESSING'");
            await().atMost(Duration.ofSeconds(60))
                    .until(() ->
                            "DONE"
                                            .equals(
                                                    jdbc.queryForObject(
                                                            "SELECT status FROM practice.fixture_task WHERE id = ?",
                                                            String.class,
                                                            id))
                                    && jdbc.queryForObject(
                                                    "SELECT count(*) FROM platform.event_publication",
                                                    Integer.class)
                                            == 0);
        }
    }

    private static int attempts(JdbcTemplate jdbc) {
        return jdbc.queryForObject(
                "SELECT coalesce(max(completion_attempts), 0) FROM platform.event_publication",
                Integer.class);
    }
}
