package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

/** Whoever had an account before BAND-107 must not meet the questions of the first visit. */
class OnboardingMigrationTest {
    @Test
    void oldAccountsSkipTheFirstVisit() throws Exception {
        var database = PostgresTestBase.freshDatabase("onboarding");
        Flyway.configure()
                .configuration(
                        ModuleMigrations.flyway(
                                        database,
                                        "identity",
                                        ModuleMigrations.MIGRATION_ROOT + "/identity",
                                        ModuleMigrations.HISTORY_TABLE)
                                .getConfiguration())
                .target("10")
                .load()
                .migrate();
        var jdbc = new JdbcTemplate(database);
        jdbc.update(
                """
                INSERT INTO identity.app_user
                  (id, auth_user_id, display_name, status, created_at, updated_at)
                VALUES (uuidv7(), 'old', 'Old', 'ACTIVE', now(), now())
                """);
        ModuleMigrations.migrate(database, ModuleMigrations.MIGRATION_ROOT, false);
        assertThat(
                        jdbc.queryForList(
                                "SELECT u.auth_user_id || ':' || m.mark"
                                        + " FROM identity.onboarding_mark m"
                                        + " JOIN identity.app_user u ON u.id = m.user_id"
                                        + " ORDER BY m.mark",
                                String.class))
                .containsExactly("old:GOAL", "old:HABIT", "old:START");
    }
}
