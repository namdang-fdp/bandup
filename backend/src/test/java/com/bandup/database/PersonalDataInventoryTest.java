package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Map;
import java.util.TreeSet;

/** Nothing about a person may be stored without saying what happens to it when they leave. */
class PersonalDataInventoryTest {
    private static final String HOW =
            "Say in docs/architecture/personal-data.md what happens to it when an account is deleted";

    private static JdbcTemplate jdbc;
    private static Map<String, PersonalDataInventory.Fate> declared;

    @BeforeAll
    static void migrate() throws Exception {
        var database = PostgresTestBase.freshDatabase("personal_data");
        ModuleMigrations.migrate(database, ModuleMigrations.MIGRATION_ROOT, false);
        jdbc = new JdbcTemplate(database);
        PersonalDataInventory.migrateNeighbours(jdbc);
        declared = PersonalDataInventory.read();
    }

    @Test
    void everyColumnThatMayPointToAPersonIsDeclared() {
        assertThat(declared.keySet()).as(HOW).containsAll(PersonalDataInventory.candidates(jdbc));
    }

    @Test
    void everyTableIsDeclaredByItselfOrByAColumn() {
        var known = new TreeSet<String>();
        for (String name : declared.keySet())
            if (!name.contains("/")) known.add(name.replaceFirst("^(\\w+\\.\\w+)\\..*", "$1"));
        assertThat(known).as(HOW).containsAll(PersonalDataInventory.tables(jdbc));
    }

    @Test
    void everyKindOfFileIsDeclared() {
        var files = new TreeSet<>(declared.keySet());
        files.removeIf(name -> !name.contains("/"));
        assertThat(files).as(HOW).isEqualTo(PersonalDataInventory.prefixes());
    }

    @Test
    void nothingIsDeclaredThatNoLongerExists() {
        var known = new TreeSet<>(PersonalDataInventory.tables(jdbc));
        known.addAll(PersonalDataInventory.candidates(jdbc));
        var stale = new TreeSet<>(declared.keySet());
        stale.removeIf(name -> name.contains("/") || known.contains(name));
        assertThat(stale).isEmpty();
    }
}
