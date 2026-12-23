package com.bandup.database;

import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.containers.PostgreSQLContainer;

import javax.sql.DataSource;

/** One shared Postgres 18 for the whole test run. */
public final class PostgresTestBase {

    public static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

    static {
        // Every cached test context keeps its own pool of 10 connections; the default is 100.
        POSTGRES.setCommand("postgres", "-c", "fsync=off", "-c", "max_connections=300");
        POSTGRES.start();
    }

    private PostgresTestBase() {}

    /** Points the application datasource at the shared container. */
    public static void register(DynamicPropertyRegistry registry) {
        registry.add("BANDUP_DB_URL", POSTGRES::getJdbcUrl);
        registry.add("BANDUP_DB_USER", POSTGRES::getUsername);
        registry.add("BANDUP_DB_PASSWORD", POSTGRES::getPassword);
    }

    /** Points the application datasource at a fresh, empty database in the shared container. */
    public static void registerFresh(DynamicPropertyRegistry registry, String name)
            throws Exception {
        freshDatabase(name);
        registry.add("BANDUP_DB_URL", () -> url(name));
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
        ds.setUrl(url(database));
        ds.setUser(POSTGRES.getUsername());
        ds.setPassword(POSTGRES.getPassword());
        return ds;
    }

    public static String url(String database) {
        return POSTGRES.getJdbcUrl().replaceFirst("/[^/?]+(\\?|$)", "/" + database + "$1");
    }
}
