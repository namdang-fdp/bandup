package com.bandup.modules.practice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.database.PostgresTestBase;
import com.bandup.modules.practice.service.FixtureTaskService;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.util.UUID;

/**
 * Acceptance 1: a rolled-back transaction leaves no publication, no job and no row. The commit case
 * is the control that shows the same path does schedule work.
 */
class RollbackTest {

    static ConfigurableApplicationContext app;
    static JdbcTemplate jdbc;

    @BeforeAll
    static void start() throws Exception {
        PostgresTestBase.freshDatabase("events_rollback");
        app = FixtureApp.start("events_rollback");
        jdbc = app.getBean(JdbcTemplate.class);
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    @Test
    void rollbackSchedulesNothing() throws Exception {
        String before = counts();

        assertThatThrownBy(() -> app.getBean(FixtureTaskService.class).requestThenFail("ok"))
                .hasMessage("rolled back on purpose");

        Thread.sleep(500); // give a wrongly-registered after-commit listener time to show up
        assertThat(counts()).isEqualTo(before);
    }

    @Test
    void commitSchedulesTheJobAndCompletesThePublication() {
        UUID id = app.getBean(FixtureTaskService.class).request("ok");

        await().atMost(Duration.ofSeconds(30))
                .until(() ->
                        "DONE"
                                .equals(
                                        jdbc.queryForObject(
                                                "SELECT status FROM practice.fixture_task WHERE id = ?",
                                                String.class,
                                                id)));
        assertThat(count("platform.event_publication")).isZero(); // completion-mode delete
        assertThat(count("platform.jobrunr_jobs")).isEqualTo(1);
    }

    /** Rows in the task, publication and job tables. */
    private static String counts() {
        return count("practice.fixture_task")
                + "/"
                + count("platform.event_publication")
                + "/"
                + count("platform.jobrunr_jobs");
    }

    private static int count(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }
}
