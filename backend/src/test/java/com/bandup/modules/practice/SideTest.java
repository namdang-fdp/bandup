package com.bandup.modules.practice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.realtime.RealtimeScheduler;
import com.bandup.infrastructure.side.Side;
import com.bandup.modules.practice.event.SpeakingFinishedEvent;
import com.bandup.modules.practice.service.FixtureTaskService;

import org.jobrunr.server.BackgroundJobServer;
import org.junit.jupiter.api.Test;
import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

/** Two backends on one database, as during a release: only the one that serves does the work. */
class SideTest {
    private static final Duration PATIENCE = Duration.ofSeconds(40);

    JdbcTemplate jdbc;

    @Test
    void onlyTheSideThatServesWorks() throws Exception {
        PostgresTestBase.freshDatabase("two_sides");
        try (var a = FixtureApp.start("two_sides", "bandup.side=a")) {
            jdbc = a.getBean(JdbcTemplate.class);
            assertThat(count("platform.jobrunr_recurring_jobs")).isZero();
            assertThat(count("platform.jobrunr_jobs")).isZero();
            var server = a.getBean(BackgroundJobServer.class);
            assertThat(server.isRunning()).isFalse();
            var jobsRanAlready = new ArrayList<Boolean>();
            a.getBean(RealtimeScheduler.class).first(() -> jobsRanAlready.add(server.isRunning()));

            serve("a");
            awaitWork(a, "a");
            assertThat(jobsRanAlready).containsExactly(false);
            assertThat(count("platform.jobrunr_recurring_jobs")).isPositive();

            // Nobody works, so whatever changes now was written by the start of the other side.
            jdbc.update("UPDATE platform.deployment SET serving = NULL");
            await().atMost(PATIENCE).until(() -> working() == null);
            UUID task = a.getBean(FixtureTaskService.class).request("ok");
            await().atMost(PATIENCE).until(() -> count(FixtureApp.FIXTURE_JOBS) == 1);
            stuckPublication();
            var before = everything();
            try (var b = FixtureApp.start("two_sides", "bandup.side=b")) {
                Thread.sleep(3_000);
                assertThat(everything()).isEqualTo(before);

                serve("b");
                awaitWork(b, "b");
                assertThat(a.getBean(Side.class).working()).isFalse();
                assertThat(a.getBean(BackgroundJobServer.class).isRunning()).isFalse();
                await().atMost(PATIENCE).until(() -> effects(task) == 1);
                // The other side may still be busy with it, so a switch does not repeat it.
                assertThat(count("platform.event_publication")).isEqualTo(1);

                // Back again, as after a release that did not work.
                serve("a");
                awaitWork(a, "a");
                assertThat(b.getBean(Side.class).working()).isFalse();
                UUID second = b.getBean(FixtureTaskService.class).request("ok");
                await().atMost(PATIENCE).until(() -> effects(second) == 1);
                assertThat(effects(task)).isEqualTo(1);
            }
        }
        assertThat(jdbcAfterwards("SELECT working FROM platform.deployment")).isEqualTo("a");
        // Nobody handed this work over, so it is finished at once.
        try (var again = FixtureApp.start("two_sides", "bandup.side=a")) {
            jdbc = again.getBean(JdbcTemplate.class);
            await().atMost(PATIENCE)
                    .until(() ->
                            jdbc.queryForObject(
                                                    "SELECT coalesce(max(completion_attempts), 0) FROM platform.event_publication",
                                                    Integer.class)
                                            > 1
                                    || count("platform.event_publication") == 0);
        }
    }

    @Test
    void aSideThatDiedLetsTheOtherOneWork() throws Exception {
        PostgresTestBase.freshDatabase("dead_side");
        try (var b = FixtureApp.start("dead_side", "bandup.side=b")) {
            jdbc = b.getBean(JdbcTemplate.class);
            jdbc.update(
                    "UPDATE platform.deployment SET serving = 'b', working = 'a', changed_at = now()");
            Thread.sleep(3_000);
            assertThat(working()).isEqualTo("a");
            jdbc.update(
                    "UPDATE platform.deployment SET changed_at = now() - interval '31 seconds'");
            awaitWork(b, "b");
        }
    }

    private void serve(String side) {
        jdbc.update("UPDATE platform.deployment SET serving = ?, changed_at = now()", side);
    }

    private void awaitWork(ConfigurableApplicationContext app, String side) {
        await().atMost(PATIENCE).until(() -> app.getBean(Side.class).working());
        assertThat(working()).isEqualTo(side);
        assertThat(app.getBean(BackgroundJobServer.class).isRunning()).isTrue();
    }

    private String working() {
        return jdbc.queryForObject("SELECT working FROM platform.deployment", String.class);
    }

    private void stuckPublication() {
        jdbc.update(
                """
                INSERT INTO platform.event_publication (id, listener_id, event_type, serialized_event, publication_date, status, completion_attempts)
                VALUES (gen_random_uuid(), 'nobody', ?,
                  '{"sessionId":"019b4000-0000-7000-8000-0000000000b1","userId":"019b4000-0000-7000-8000-0000000000b2","attemptSectionId":null,"graded":false}',
                  now(), 'PROCESSING', 1)
                """,
                SpeakingFinishedEvent.class.getName());
    }

    private int effects(UUID task) {
        return jdbc.queryForObject(
                "SELECT effects FROM practice.fixture_task WHERE id = ?", Integer.class, task);
    }

    private int count(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }

    /** Every table of the application with a hash of what is in it. */
    private Map<String, String> everything() {
        var tables = new TreeMap<String, String>();
        for (String table :
                jdbc.queryForList(
                        """
                        SELECT format('%I.%I', schemaname, tablename) FROM pg_tables
                        WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
                        """,
                        String.class))
            tables.put(
                    table,
                    jdbc.queryForObject(
                            "SELECT md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) FROM "
                                    + table
                                    + " t",
                            String.class));
        return tables;
    }

    private static String jdbcAfterwards(String sql) {
        var source = new PGSimpleDataSource();
        source.setUrl(PostgresTestBase.url("two_sides"));
        source.setUser(PostgresTestBase.POSTGRES.getUsername());
        source.setPassword(PostgresTestBase.POSTGRES.getPassword());
        return new JdbcTemplate(source).queryForObject(sql, String.class);
    }
}
