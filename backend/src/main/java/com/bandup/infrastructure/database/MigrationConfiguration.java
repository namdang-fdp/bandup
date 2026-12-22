package com.bandup.infrastructure.database;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.boot.jpa.autoconfigure.EntityManagerFactoryDependsOnPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

import javax.sql.DataSource;

/**
 * Migrates every module schema when the context starts; the dev profile also loads the dev seed.
 */
@Configuration(proxyBeanMethods = false)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class MigrationConfiguration implements InitializingBean {
    DataSource dataSource;
    Environment environment;

    /** Hibernate validates the mappings, so it has to start after the migrations. */
    @Bean
    static EntityManagerFactoryDependsOnPostProcessor migrationsBeforeHibernate() {
        return new EntityManagerFactoryDependsOnPostProcessor(MigrationConfiguration.class);
    }

    @Override
    public void afterPropertiesSet() {
        boolean dev = environment.acceptsProfiles(Profiles.of("dev"));
        if (dev && environment.acceptsProfiles(Profiles.of("prod"))) {
            throw new IllegalStateException(
                    "Profiles dev and prod are both active; dev seed data must never reach prod");
        }
        ModuleMigrations.migrate(dataSource, ModuleMigrations.MIGRATION_ROOT, dev);
    }
}
