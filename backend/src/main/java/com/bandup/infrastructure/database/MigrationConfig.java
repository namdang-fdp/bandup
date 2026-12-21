package com.bandup.infrastructure.database;

import javax.sql.DataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

@Configuration(proxyBeanMethods = false)
class MigrationConfig {

    /** Marker bean: depend on it ({@code @DependsOn("moduleMigrations")}) to run after every schema is migrated. */
    record MigrationsApplied() {}

    @Bean(name = "moduleMigrations")
    MigrationsApplied moduleMigrations(DataSource dataSource, Environment environment) {
        boolean dev = environment.acceptsProfiles(Profiles.of("dev"));
        if (dev && environment.acceptsProfiles(Profiles.of("prod"))) {
            throw new IllegalStateException("Profiles dev and prod are both active; dev seed data must never reach prod");
        }
        ModuleMigrations.migrate(dataSource, ModuleMigrations.MIGRATION_ROOT, dev);
        return new MigrationsApplied();
    }
}
