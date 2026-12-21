package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import javax.sql.DataSource;

/**
 * Structural rules from modules.md and database.md, each proven able to fail by a negative control.
 */
class SchemaGuardsTest {

    private static final String CROSS_SCHEMA_FK =
            "SELECT c.conrelid::regclass::text || ' -> ' || c.confrelid::regclass::text FROM pg_constraint c"
                    + " WHERE c.contype = 'f' AND c.connamespace::regnamespace::text = ANY(?)"
                    + " AND c.connamespace <> (SELECT relnamespace FROM pg_class WHERE oid = c.confrelid)";

    // Leading index column must be the FK column; partial indexes do not count.
    private static final String UNINDEXED_FK =
            "SELECT c.conrelid::regclass::text || '.' || c.conname FROM pg_constraint c"
                    + " WHERE c.contype = 'f' AND c.connamespace::regnamespace::text = ANY(?)"
                    + " AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid"
                    + " AND i.indpred IS NULL AND i.indkey[0] = c.conkey[1])";

    private static Object schemas(List<String> names) {
        return names.toArray(String[]::new);
    }

    @Test
    void noForeignKeyCrossesASchema() throws Exception {
        var jdbc = new JdbcTemplate(migrated("guard_real"));
        assertThat(
                        jdbc.queryForList(
                                CROSS_SCHEMA_FK, String.class, schemas(ModuleMigrations.MODULES)))
                .isEmpty();
    }

    @Test
    void crossSchemaCheckCatchesAForeignKeyThatCrossesASchema() throws Exception {
        var jdbc = new JdbcTemplate(PostgresTestBase.freshDatabase("guard_cross"));
        jdbc.execute("CREATE SCHEMA neg_a; CREATE SCHEMA neg_b");
        jdbc.execute("CREATE TABLE neg_a.parent (id int PRIMARY KEY)");
        jdbc.execute(
                "CREATE TABLE neg_b.child (id int PRIMARY KEY, p int REFERENCES neg_a.parent(id))");
        assertThat(
                        jdbc.queryForList(
                                CROSS_SCHEMA_FK, String.class, schemas(List.of("neg_a", "neg_b"))))
                .containsExactly("neg_b.child -> neg_a.parent");
    }

    @Test
    void everyForeignKeyHasAnIndexLedByItsColumn() throws Exception {
        var jdbc = new JdbcTemplate(migrated("guard_index"));
        assertThat(jdbc.queryForList(UNINDEXED_FK, String.class, schemas(ModuleMigrations.MODULES)))
                .isEmpty();
    }

    @Test
    void indexCheckCatchesAnUnindexedAndAPartiallyIndexedForeignKey() throws Exception {
        var jdbc = new JdbcTemplate(PostgresTestBase.freshDatabase("guard_noindex"));
        jdbc.execute("CREATE SCHEMA neg_c");
        jdbc.execute("CREATE TABLE neg_c.parent (id int PRIMARY KEY)");
        jdbc.execute(
                "CREATE TABLE neg_c.bare (id int PRIMARY KEY, p int REFERENCES neg_c.parent(id))");
        jdbc.execute(
                "CREATE TABLE neg_c.partial (id int PRIMARY KEY, p int REFERENCES neg_c.parent(id), live boolean)");
        jdbc.execute("CREATE INDEX ON neg_c.partial (p) WHERE live");
        jdbc.execute(
                "CREATE TABLE neg_c.fine (id int PRIMARY KEY, p int REFERENCES neg_c.parent(id))");
        jdbc.execute("CREATE INDEX ON neg_c.fine (p)");
        assertThat(jdbc.queryForList(UNINDEXED_FK, String.class, schemas(List.of("neg_c"))))
                .hasSize(2)
                .anyMatch(s -> s.startsWith("neg_c.bare."))
                .anyMatch(s -> s.startsWith("neg_c.partial."));
    }

    private static DataSource migrated(String name) throws Exception {
        var ds = PostgresTestBase.freshDatabase(name);
        ModuleMigrations.migrate(ds, ModuleMigrations.MIGRATION_ROOT, false);
        return ds;
    }
}
