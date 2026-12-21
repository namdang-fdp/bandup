package com.bandup.infrastructure.database;

import javax.sql.DataSource;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

/** Migrates every module schema when the context starts; the dev profile also loads the dev seed. */
@Configuration(proxyBeanMethods = false)
class MigrationConfig implements InitializingBean {

    private final DataSource dataSource;
    private final Environment environment;

    MigrationConfig(DataSource dataSource, Environment environment) {
        this.dataSource = dataSource;
        this.environment = environment;
    }

    @Override
    public void afterPropertiesSet() {
        boolean dev = environment.acceptsProfiles(Profiles.of("dev"));
        if (dev && environment.acceptsProfiles(Profiles.of("prod"))) {
            throw new IllegalStateException("Profiles dev and prod are both active; dev seed data must never reach prod");
        }
        ModuleMigrations.migrate(dataSource, ModuleMigrations.MIGRATION_ROOT, dev);
    }
}
