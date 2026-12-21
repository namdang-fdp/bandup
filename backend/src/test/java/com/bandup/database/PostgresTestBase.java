package com.bandup.database;

import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.containers.PostgreSQLContainer;

import javax.sql.DataSource;

/** One shared Postgres 18 for the whole test run. */
public final class PostgresTestBase {

    public static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

    static {
        POSTGRES.start();
    }

    private PostgresTestBase() {}

    /** Points the application datasource at the shared container. */
    public static void register(DynamicPropertyRegistry registry) {
        registry.add("BANDUP_DB_URL", POSTGRES::getJdbcUrl);
        registry.add("BANDUP_DB_USER", POSTGRES::getUsername);
        registry.add("BANDUP_DB_PASSWORD", POSTGRES::getPassword);
    }

    /** A fresh, empty database inside the shared container; Flyway creates the schemas. */
    public static DataSource freshDatabase(String name) throws Exception {
        try (var c = admin(POSTGRES.getDatabaseName()).getConnection();
                var s = c.createStatement()) {
            s.execute("DROP DATABASE IF EXISTS " + name + " WITH (FORCE)");
            s.execute("CREATE DATABASE " + name);
        }
        return admin(name);
    }

    private static PGSimpleDataSource admin(String database) {
        var ds = new PGSimpleDataSource();
        ds.setUrl(POSTGRES.getJdbcUrl().replaceFirst("/[^/?]+(\\?|$)", "/" + database + "$1"));
        ds.setUser(POSTGRES.getUsername());
        ds.setPassword(POSTGRES.getPassword());
        return ds;
    }
}
