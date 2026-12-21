package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.Map;
import java.util.stream.Collectors;

import javax.sql.DataSource;

/** The real V1 baselines on a clean Postgres 18. */
class BaselineSchemaTest {

    private static final Map<String, Integer> TABLES =
            Map.of(
                    "identity",
                    6,
                    "billing",
                    6,
                    "content",
                    15,
                    "practice",
                    7,
                    "vocabulary",
                    7,
                    "analytics",
                    5,
                    "engagement",
                    5,
                    "room",
                    6,
                    "community",
                    6);

    private static DataSource ds;
    private static JdbcTemplate jdbc;

    @BeforeAll
    static void migrate() throws Exception {
        ds = PostgresTestBase.freshDatabase("baseline");
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        jdbc = new JdbcTemplate(ds);
    }

    @Test
    void cleanDatabaseHasExactly63BusinessTablesSplitBySchema() {
        var perSchema =
                jdbc
                        .queryForList(
                                "SELECT table_schema AS s, count(*) AS n FROM information_schema.tables"
                                        + " WHERE table_type = 'BASE TABLE' AND table_name NOT LIKE 'flyway%'"
                                        + " AND table_schema = ANY(?) GROUP BY 1",
                                (Object) ModuleMigrations.MODULES.toArray(String[]::new))
                        .stream()
                        .collect(
                                Collectors.toMap(
                                        r -> (String) r.get("s"),
                                        r -> ((Number) r.get("n")).intValue()));
        assertThat(perSchema).isEqualTo(TABLES);
        assertThat(perSchema.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(63);
    }

    @Test
    void onlyPlatformLivesOutsideTheNineSchemasAndNoTablesOwnedByOtherComponents() {
        assertThat(
                        jdbc.queryForList(
                                "SELECT table_schema || '.' || table_name FROM information_schema.tables"
                                        + " WHERE table_schema NOT IN ('pg_catalog', 'information_schema') AND table_schema <> ALL(?)"
                                        + " AND table_type = 'BASE TABLE'",
                                String.class,
                                (Object) ModuleMigrations.MODULES.toArray(String[]::new)))
                .containsExactlyInAnyOrder(
                        "platform.event_publication", "platform.flyway_schema_history");
        assertThat(
                        jdbc.queryForList(
                                "SELECT table_name FROM information_schema.tables WHERE table_schema = ANY(?)"
                                        + " AND (table_name = 'event_publication' OR table_name LIKE 'jobrunr%' OR table_name LIKE 'ai_cost%')",
                                String.class,
                                (Object) ModuleMigrations.MODULES.toArray(String[]::new)))
                .isEmpty();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM pg_namespace WHERE nspname = 'auth'",
                                Integer.class))
                .isZero();
    }

    @Test
    void everySchemaRecordedItsV1() {
        for (String module : ModuleMigrations.MODULES) {
            var rows =
                    jdbc.queryForList(
                            "SELECT version, success FROM "
                                    + module
                                    + ".flyway_schema_history WHERE version IS NOT NULL");
            assertThat(rows).as(module).hasSize(1);
            assertThat(rows.get(0)).containsEntry("version", "1").containsEntry("success", true);
        }
    }

    @Test
    void runningAgainChangesNothingAndValidates() {
        String before = snapshot();
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        assertThat(snapshot()).isEqualTo(before);
        for (String module : ModuleMigrations.MODULES) {
            var flyway =
                    ModuleMigrations.flyway(
                            ds,
                            module,
                            ModuleMigrations.MIGRATION_ROOT + "/" + module,
                            ModuleMigrations.HISTORY_TABLE);
            assertThat(flyway.migrate().migrationsExecuted).as(module).isZero();
            assertThat(flyway.validateWithResult().validationSuccessful).as(module).isTrue();
        }
    }

    /**
     * Checksums, columns, constraints and indexes: any drift after a re-run changes this string.
     */
    private static String snapshot() {
        var schemas = (Object) ModuleMigrations.MODULES.toArray(String[]::new);
        var parts = new ArrayList<String>();
        for (String module : ModuleMigrations.MODULES) {
            parts.add(
                    jdbc.queryForList(
                                    "SELECT version, checksum, success FROM "
                                            + module
                                            + ".flyway_schema_history ORDER BY installed_rank")
                            .toString());
        }
        parts.add(
                jdbc.queryForList(
                                "SELECT table_schema, table_name, column_name, data_type, is_nullable FROM information_schema.columns"
                                        + " WHERE table_schema = ANY(?) ORDER BY 1,2,ordinal_position",
                                schemas)
                        .toString());
        parts.add(
                jdbc.queryForList(
                                "SELECT conrelid::regclass::text AS t, conname, pg_get_constraintdef(oid) AS d FROM pg_constraint"
                                        + " WHERE connamespace::regnamespace::text = ANY(?) ORDER BY 1,2",
                                schemas)
                        .toString());
        parts.add(
                jdbc.queryForList(
                                "SELECT indexdef FROM pg_indexes WHERE schemaname = ANY(?) ORDER BY 1",
                                schemas)
                        .toString());
        return String.join("\n", parts);
    }
}
