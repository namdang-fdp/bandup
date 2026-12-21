package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.jobrunr.storage.sql.common.DatabaseCreator;
import org.jobrunr.storage.sql.postgres.PostgresStorageProvider;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Fails when a Modulith or JobRunr upgrade changes the platform tables, so the upgrade gets a
 * deliberate migration instead of a silent schema drift.
 */
class PlatformDriftTest {

    /** JobRunr 9.1.1 scripts for Postgres; a new script means a schema change to review. */
    private static final List<String> JOBRUNR_SCRIPTS =
            List.of(
                    "v000__create_migrations_table.sql",
                    "v001__create_job_table.sql",
                    "v002__create_recurring_job_table.sql",
                    "v003__create_background_job_server_table.sql",
                    "v004__create_job_stats_view.sql",
                    "v005__update_job_stats_view.sql",
                    "v006__alter_table_jobs_add_recurringjob.sql",
                    "v007__alter_table_backgroundjobserver_add_delete_config.sql",
                    "v008__alter_table_jobs_increase_jobAsJson_size.sql",
                    "v009__change_jobrunr_job_counters_to_jobrunr_metadata.sql",
                    "v010__change_job_stats.sql",
                    "v011__change_sqlserver_text_to_varchar.sql",
                    "v012__change_oracle_alter_jobrunr_metadata_column_size.sql",
                    "v013__alter_table_recurring_job_add_createdAt.sql",
                    "v014__improve_job_stats.sql",
                    "v015__alter_table_backgroundjobserver_add_name.sql",
                    "v016__alter_jobs_stats_add_awaiting_jobs.sql",
                    "v017__change_job_stats_view_to_sql_security_invoker.sql");

    @Test
    void eventPublicationMatchesTheModulithSchema() throws Exception {
        String ours =
                read("db/platform/V1__event_publication.sql")
                        .lines()
                        .filter(line -> !line.startsWith("--"))
                        .reduce("", (a, b) -> a + b + "\n");
        String modulith =
                read("org/springframework/modulith/events/jdbc/schemas/v2/schema-postgresql.sql");
        assertThat(ours.strip()).isEqualTo(modulith.strip());
    }

    @Test
    void jobRunrAppliesExactlyThePinnedScripts() throws Exception {
        var ds = PostgresTestBase.freshDatabase("platform_drift");
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        new DatabaseCreator(ds, "platform.", PostgresStorageProvider.class).runMigrations();

        assertThat(
                        new JdbcTemplate(ds)
                                .queryForList(
                                        "SELECT script FROM platform.jobrunr_migrations ORDER BY script",
                                        String.class))
                .containsExactlyElementsOf(JOBRUNR_SCRIPTS);
    }

    private static String read(String path) throws Exception {
        return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
    }
}
