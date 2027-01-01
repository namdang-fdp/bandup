package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import javax.sql.DataSource;

/** The real V1 baselines on a clean Postgres 18. */
class BaselineSchemaTest {

    private static final Map<String, Integer> TABLES =
            Map.ofEntries(
                    Map.entry("control", 5),
                    Map.entry("identity", 11),
                    Map.entry("intake", 4),
                    Map.entry("billing", 11),
                    Map.entry("content", 22),
                    Map.entry("practice", 19),
                    Map.entry("vocabulary", 15),
                    Map.entry("analytics", 7),
                    Map.entry("engagement", 14),
                    Map.entry("room", 24),
                    Map.entry("community", 16),
                    Map.entry("monitor", 6),
                    Map.entry("town", 1));

    private static DataSource ds;
    private static JdbcTemplate jdbc;

    @BeforeAll
    static void migrate() throws Exception {
        ds = PostgresTestBase.freshDatabase("baseline");
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        jdbc = new JdbcTemplate(ds);
    }

    @Test
    void cleanDatabaseHasExactlyTheBusinessTablesSplitBySchema() {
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
        assertThat(perSchema.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(155);
    }

    @Test
    void onlyPlatformLivesOutsideTheModuleSchemasAndNoTablesOwnedByOtherComponents() {
        assertThat(
                        jdbc.queryForList(
                                "SELECT table_schema || '.' || table_name FROM information_schema.tables"
                                        + " WHERE table_schema NOT IN ('pg_catalog', 'information_schema') AND table_schema <> ALL(?)"
                                        + " AND table_type = 'BASE TABLE'",
                                String.class,
                                (Object) ModuleMigrations.MODULES.toArray(String[]::new)))
                .containsExactlyInAnyOrder(
                        "platform.deployment",
                        "platform.erased_object",
                        "platform.event_publication",
                        "platform.flyway_schema_history");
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
    void everySchemaRecordedItsMigrations() {
        for (String module : ModuleMigrations.MODULES) {
            assertThat(
                            jdbc.queryForList(
                                    "SELECT version FROM "
                                            + module
                                            + ".flyway_schema_history WHERE version IS NOT NULL AND success"
                                            + " ORDER BY installed_rank",
                                    String.class))
                    .as(module)
                    .isEqualTo(
                            switch (module) {
                                case "identity" ->
                                        List.of(
                                                "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
                                                "11", "12");
                                case "practice" ->
                                        List.of(
                                                "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
                                                "11", "12", "13", "14", "15", "16");
                                case "community" -> List.of("1", "2", "3", "4", "5", "6", "7");
                                case "vocabulary" ->
                                        List.of(
                                                "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
                                                "11", "12", "13", "14", "15");
                                case "engagement" ->
                                        List.of(
                                                "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
                                                "11");
                                case "billing" ->
                                        List.of("1", "2", "3", "4", "5", "6", "7", "8", "9");
                                case "room" -> List.of("1", "2", "3", "4", "5", "6");
                                case "content" ->
                                        List.of(
                                                "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
                                                "11", "12", "13", "14", "15", "16", "17", "18");
                                case "intake" -> List.of("1");
                                case "analytics" -> List.of("1", "2", "3");
                                default -> List.of("1");
                            });
        }
    }

    @Test
    void referenceRolesCarryTheirPermissions() {
        assertThat(
                        jdbc.queryForList(
                                "SELECT r.code || ':' || coalesce(string_agg(p.code, ',' ORDER BY p.code), '')"
                                        + " FROM identity.role r"
                                        + " LEFT JOIN identity.role_permission rp ON rp.role_id = r.id"
                                        + " LEFT JOIN identity.permission p ON p.id = rp.permission_id"
                                        + " GROUP BY r.code ORDER BY r.code",
                                String.class))
                .containsExactly(
                        "ADMIN:billing:manage,blog:review,content:publish,content:review,idea:manage,room:moderate,user:manage",
                        "CONTENT_REVIEWER:blog:review,content:publish,content:review",
                        "USER:blog:write,content:write");
    }

    @Test
    void existingUsersBecomeLearners() throws Exception {
        var old = PostgresTestBase.freshDatabase("identity_v1");
        Flyway.configure()
                .configuration(
                        ModuleMigrations.flyway(
                                        old,
                                        "identity",
                                        ModuleMigrations.MIGRATION_ROOT + "/identity",
                                        ModuleMigrations.HISTORY_TABLE)
                                .getConfiguration())
                .target("1")
                .load()
                .migrate();
        var before = new JdbcTemplate(old);
        before.execute(
                "INSERT INTO identity.app_user (id, auth_user_id, display_name, status, created_at, updated_at)"
                        + " VALUES (gen_random_uuid(), 'old', 'Old', 'ACTIVE', now(), now())");
        // A database the dev seed filled before BAND-19 already holds this role.
        before.execute(
                "INSERT INTO identity.role (id, code, name, created_at)"
                        + " VALUES ('00000000-0000-7000-8000-000000000103', 'USER', 'Learner', now())");

        ModuleMigrations.migrate(old, ModuleMigrations.MIGRATION_ROOT, false);

        assertThat(
                        before.queryForList(
                                "SELECT r.code FROM identity.user_role ur JOIN identity.role r ON r.id = ur.role_id",
                                String.class))
                .containsExactly("USER");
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
