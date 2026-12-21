package com.bandup.database;

import java.nio.file.Path;
import javax.sql.DataSource;
import org.postgresql.ds.PGSimpleDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;

/** One shared Postgres 18 for the whole test run; schemas come from the provisioning script. */
public final class PostgresTestBase {

    public static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18");

    static {
        POSTGRES.withCopyFileToContainer(
                MountableFile.forHostPath(Path.of("db/provision/01-schemas.sql").toAbsolutePath()),
                "/docker-entrypoint-initdb.d/01-schemas.sql");
        POSTGRES.start();
    }

    private PostgresTestBase() {}

    /** Points the application datasource at the shared container. */
    public static void register(DynamicPropertyRegistry registry) {
        registry.add("BANDUP_DB_URL", POSTGRES::getJdbcUrl);
        registry.add("BANDUP_DB_USER", POSTGRES::getUsername);
        registry.add("BANDUP_DB_PASSWORD", POSTGRES::getPassword);
    }

    /** A fresh database inside the shared container, with the nine empty schemas provisioned. */
    public static DataSource freshDatabase(String name) throws Exception {
        try (var c = admin(POSTGRES.getDatabaseName()).getConnection(); var s = c.createStatement()) {
            s.execute("DROP DATABASE IF EXISTS " + name + " WITH (FORCE)");
            s.execute("CREATE DATABASE " + name);
        }
        var ds = admin(name);
        try (var c = ds.getConnection(); var s = c.createStatement()) {
            s.execute(java.nio.file.Files.readString(Path.of("db/provision/01-schemas.sql")));
        }
        return ds;
    }

    private static PGSimpleDataSource admin(String database) {
        var ds = new PGSimpleDataSource();
        ds.setUrl(POSTGRES.getJdbcUrl().replaceFirst("/[^/?]+(\\?|$)", "/" + database + "$1"));
        ds.setUser(POSTGRES.getUsername());
        ds.setPassword(POSTGRES.getPassword());
        return ds;
    }
}
