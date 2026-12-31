package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;

import javax.sql.DataSource;

class ModuleMigrationsTest {

    private static final String OK = "classpath:db/test/ok";

    @Test
    void everyModuleSchemaGetsItsOwnHistory() throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase("mm_history");
        ModuleMigrations.migrate(ds, OK, false);

        var jdbc = new JdbcTemplate(ds);
        for (String module : ModuleMigrations.MODULES) {
            var rows =
                    jdbc.queryForList(
                            "SELECT version, success FROM "
                                    + module
                                    + ".flyway_schema_history WHERE version IS NOT NULL");
            assertThat(rows).as(module).hasSize(1);
            assertThat(rows.get(0)).containsEntry("version", "1").containsEntry("success", true);
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM information_schema.tables WHERE table_name = 'flyway_schema_history'",
                                Integer.class))
                .isEqualTo(14); // thirteen modules and platform
    }

    @Test
    void runningAgainChangesNothing() throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase("mm_rerun");
        ModuleMigrations.migrate(ds, OK, false);
        var jdbc = new JdbcTemplate(ds);
        String before = snapshot(jdbc);

        ModuleMigrations.migrate(ds, OK, false);

        assertThat(snapshot(jdbc)).isEqualTo(before);
        for (String module : ModuleMigrations.MODULES) {
            assertThat(
                            ModuleMigrations.flyway(
                                            ds, module, OK + "/" + module, "flyway_schema_history")
                                    .migrate()
                                    .migrationsExecuted)
                    .as(module)
                    .isZero();
        }
    }

    @Test
    void validateIsGreenForEverySchema() throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase("mm_validate");
        ModuleMigrations.migrate(ds, OK, false);
        for (String module : ModuleMigrations.MODULES) {
            var result =
                    ModuleMigrations.flyway(ds, module, OK + "/" + module, "flyway_schema_history")
                            .validateWithResult();
            assertThat(result.validationSuccessful).as(module).isTrue();
        }
    }

    @Test
    void aBrokenSchemaStopsStartupAndLaterSchemasStayEmpty() throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase("mm_broken");

        assertThatThrownBy(() -> ModuleMigrations.migrate(ds, "classpath:db/test/broken", false))
                .hasMessageContaining("billing");

        var jdbc = new JdbcTemplate(ds);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'content'",
                                Integer.class))
                .isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM information_schema.tables"
                                        + " WHERE table_schema = 'billing' AND table_name = 'probe'",
                                Integer.class))
                .as("failed migration is rolled back")
                .isZero();
    }

    @Test
    void aMissingLocationStopsStartupInsteadOfMigratingNothing() throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase("mm_missing");
        assertThatThrownBy(() -> ModuleMigrations.migrate(ds, "classpath:db/does-not-exist", false))
                .hasMessageContaining("control");
    }

    @Test
    void aMigrationDoesNotWaitLongForALockAndLeavesNothingBehind() throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase("mm_lock");
        ModuleMigrations.migrate(ds, OK, false);
        var jdbc = new JdbcTemplate(ds);
        try (var busy = ds.getConnection()) {
            busy.setAutoCommit(false);
            busy.createStatement().execute("SELECT * FROM control.probe");
            assertThatThrownBy(() -> ModuleMigrations.migrate(ds, "classpath:db/test/lock", false))
                    .hasStackTraceContaining("lock timeout");
            busy.rollback();
        }
        assertThat(jdbc.queryForObject("SHOW lock_timeout", String.class)).isEqualTo("0");
        ModuleMigrations.migrate(ds, "classpath:db/test/lock", false);
    }

    /** Checksums plus every column, so any drift after a re-run shows up. */
    private static String snapshot(JdbcTemplate jdbc) {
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
                                (Object) ModuleMigrations.MODULES.toArray(String[]::new))
                        .toString());
        return String.join("\n", parts);
    }
}
