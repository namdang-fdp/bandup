package com.bandup.infrastructure.database;

import org.springframework.boot.sql.init.dependency.AbstractBeansOfTypeDatabaseInitializerDetector;

import java.util.Set;

/**
 * Tells Boot that {@link MigrationConfiguration} initializes the database, so beans marked
 * {@code @DependsOnDatabaseInitialization} (JobRunr's storage provider) start after it.
 */
class ModuleMigrationsInitializerDetector extends AbstractBeansOfTypeDatabaseInitializerDetector {

    @Override
    protected Set<Class<?>> getDatabaseInitializerBeanTypes() {
        return Set.of(MigrationConfiguration.class);
    }
}
