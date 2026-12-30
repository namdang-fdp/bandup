package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import org.jobrunr.dashboard.JobRunrDashboardWebServer;
import org.jobrunr.storage.StorageProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** The application boots on an empty database and keeps framework tables in {@code platform}. */
@SpringBootTest
class PlatformSchemaTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired ConfigurableListableBeanFactory beanFactory;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "platform_boot");
    }

    @Test
    void jobStorageWaitsForTheMigrations() {
        // JobRunr creates its tables in platform, which only exists after the migrations ran.
        for (String name : beanFactory.getBeanNamesForType(StorageProvider.class)) {
            assertThat(beanFactory.getBeanDefinition(name).getDependsOn())
                    .as(name)
                    .contains("migrationConfiguration");
        }
        assertThat(beanFactory.getBeanNamesForType(StorageProvider.class)).isNotEmpty();
    }

    @Test
    void dashboardIsOff() {
        // It has no route through Spring Security.
        assertThat(beanFactory.getBeanNamesForType(JobRunrDashboardWebServer.class)).isEmpty();
    }

    @Test
    void platformHoldsOnlyFrameworkTables() {
        var tables =
                jdbc.queryForList(
                        "SELECT table_name FROM information_schema.tables"
                                + " WHERE table_schema = 'platform' AND table_type = 'BASE TABLE'",
                        String.class);
        assertThat(tables)
                .contains(
                        "event_publication",
                        "deployment",
                        "erased_object",
                        "flyway_schema_history",
                        "jobrunr_jobs")
                .allMatch(t ->
                        t.equals("event_publication")
                                || t.equals("deployment")
                                || t.equals("erased_object")
                                || t.equals("flyway_schema_history")
                                || t.startsWith("jobrunr_"));
        assertThat(
                        jdbc.queryForList(
                                "SELECT table_schema || '.' || table_name FROM information_schema.tables"
                                        + " WHERE table_schema <> 'platform'"
                                        + " AND (table_name LIKE 'jobrunr%' OR table_name = 'event_publication')",
                                String.class))
                .isEmpty();
    }
}
