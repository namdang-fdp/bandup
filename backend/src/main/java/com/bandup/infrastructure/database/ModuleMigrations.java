package com.bandup.infrastructure.database;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;

import java.util.List;

import javax.sql.DataSource;

/**
 * Runs Flyway for the technical {@code platform} schema, then once per module schema in a fixed
 * order, each with its own history table. The first failure stops the run, so the application never
 * starts on a half-migrated database.
 */
public final class ModuleMigrations {

    public static final List<String> MODULES =
            List.of(
                    "control",
                    "identity",
                    "intake",
                    "billing",
                    "content",
                    "practice",
                    "vocabulary",
                    "analytics",
                    "engagement",
                    "room",
                    "community",
                    "monitor",
                    "town");

    /** Framework tables (Modulith event publications, JobRunr), kept apart from the modules. */
    public static final String PLATFORM_SCHEMA = "platform";

    public static final String PLATFORM_LOCATION = "classpath:db/platform";
    public static final String MIGRATION_ROOT = "classpath:db/migration";
    public static final String SEED_ROOT = "classpath:db/dev";
    public static final String HISTORY_TABLE = "flyway_schema_history";
    public static final String SEED_HISTORY_TABLE = "flyway_seed_history";

    private ModuleMigrations() {}

    /**
     * Migrates {@code platform} and every module; with {@code seed} also applies the dev seed (its
     * own history table).
     */
    public static void migrate(DataSource dataSource, String migrationRoot, boolean seed) {
        run(flyway(dataSource, PLATFORM_SCHEMA, PLATFORM_LOCATION, HISTORY_TABLE), PLATFORM_SCHEMA);
        for (String module : MODULES) {
            run(flyway(dataSource, module, migrationRoot + "/" + module, HISTORY_TABLE), module);
        }
        if (seed) {
            for (String module : MODULES) {
                if (hasLocation(SEED_ROOT + "/" + module)) {
                    run(seedFlyway(dataSource, module), module);
                }
            }
        }
    }

    public static Flyway flyway(
            DataSource dataSource, String schema, String location, String historyTable) {
        return Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .defaultSchema(schema)
                .table(historyTable)
                .locations(location)
                .createSchemas(
                        true) // Flyway creates the module schema; the app role owns the database
                .failOnMissingLocations(
                        true) // a typo'd location must not look like "nothing to migrate"
                .callbacks(new LockTimeout())
                .cleanDisabled(true)
                .validateOnMigrate(true)
                .load();
    }

    /**
     * The seed has its own history table in a schema that is already populated, so Flyway needs a
     * baseline row (version 0) to accept it; V1 of the seed still runs.
     */
    public static Flyway seedFlyway(DataSource dataSource, String module) {
        return Flyway.configure()
                .configuration(
                        flyway(dataSource, module, SEED_ROOT + "/" + module, SEED_HISTORY_TABLE)
                                .getConfiguration())
                .baselineOnMigrate(true)
                .baselineVersion("0")
                .load();
    }

    private static void run(Flyway flyway, String module) {
        try {
            flyway.migrate();
        } catch (FlywayException e) {
            throw new IllegalStateException("Flyway migration failed for schema " + module, e);
        }
    }

    private static boolean hasLocation(String location) {
        String path = location.substring("classpath:".length());
        return Thread.currentThread().getContextClassLoader().getResource(path) != null;
    }
}
