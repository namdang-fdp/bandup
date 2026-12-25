package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.BandUpApplication;
import com.bandup.infrastructure.database.ModuleMigrations;

import org.junit.jupiter.api.Test;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;

class DevSeedTest {

    private static int count(JdbcTemplate jdbc, String table) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
    }

    private static boolean seedHistoryExists(JdbcTemplate jdbc, String schema) {
        return jdbc.queryForObject(
                "SELECT to_regclass(?) IS NOT NULL",
                Boolean.class,
                schema + ".flyway_seed_history");
    }

    @Test
    void withoutTheSeedFlagNothingIsSeeded() throws Exception {
        var jdbc = new JdbcTemplate(freshMigrated("seed_off", false));
        assertThat(count(jdbc, "identity.app_user")).isZero();
        assertThat(count(jdbc, "billing.plan WHERE is_active")).as("nothing is on sale").isZero();
        assertThat(count(jdbc, "content.topic")).isZero();
        for (String module : ModuleMigrations.MODULES) {
            assertThat(seedHistoryExists(jdbc, module)).as(module).isFalse();
        }
    }

    @Test
    void theSeedLoadsValidDataAndRerunningChangesNothing() throws Exception {
        DataSource ds = freshMigrated("seed_on", true);
        var jdbc = new JdbcTemplate(ds);
        assertThat(count(jdbc, "identity.app_user")).isEqualTo(2);
        assertThat(count(jdbc, "identity.user_role")).isEqualTo(2);
        assertThat(count(jdbc, "billing.plan WHERE is_active")).isEqualTo(3);
        assertThat(count(jdbc, "content.topic")).isEqualTo(2);
        assertThat(count(jdbc, "practice.attempt"))
                .as("modules without a seed stay empty")
                .isZero();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM identity.flyway_seed_history WHERE success AND version = '1'",
                                Integer.class))
                .isEqualTo(1);

        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, true);

        assertThat(count(jdbc, "identity.app_user")).isEqualTo(2);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM identity.flyway_seed_history WHERE version = '1'",
                                Integer.class))
                .isEqualTo(1);
    }

    @Test
    void seedHistoryNeverMixesWithTheSchemaHistory() throws Exception {
        var jdbc = new JdbcTemplate(freshMigrated("seed_split", true));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM identity.flyway_schema_history WHERE version IS NOT NULL",
                                Integer.class))
                .isEqualTo(5);
    }

    // ---- through the real application: the profile is the only switch --------------------------

    @Test
    void defaultProfileStartsWithoutSeed() throws Exception {
        try (var context = start("app_default")) {
            assertThat(
                            count(
                                    new JdbcTemplate(context.getBean(DataSource.class)),
                                    "identity.app_user"))
                    .isZero();
        }
    }

    @Test
    void devProfileSeeds() throws Exception {
        try (var context = start("app_dev", "dev")) {
            assertThat(
                            count(
                                    new JdbcTemplate(context.getBean(DataSource.class)),
                                    "identity.app_user"))
                    .isEqualTo(2);
        }
    }

    @Test
    void devTogetherWithProdRefusesToStart() {
        assertThatThrownBy(() -> start("app_both", "dev", "prod"))
                .hasRootCauseMessage(
                        "Profiles dev and prod are both active; dev seed data must never reach prod");
    }

    private static DataSource freshMigrated(String name, boolean seed) throws Exception {
        DataSource ds = PostgresTestBase.freshDatabase(name);
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, seed);
        return ds;
    }

    private static ConfigurableApplicationContext start(String database, String... profiles)
            throws Exception {
        PostgresTestBase.freshDatabase(database);
        String url =
                PostgresTestBase.POSTGRES
                        .getJdbcUrl()
                        .replaceFirst("/[^/?]+(\\?|$)", "/" + database + "$1");
        return new SpringApplicationBuilder(BandUpApplication.class)
                .web(WebApplicationType.SERVLET)
                .profiles(profiles)
                .properties(
                        "server.port=0",
                        "BANDUP_DB_URL=" + url,
                        "BANDUP_DB_USER=" + PostgresTestBase.POSTGRES.getUsername(),
                        "BANDUP_DB_PASSWORD=" + PostgresTestBase.POSTGRES.getPassword())
                .run();
    }
}
