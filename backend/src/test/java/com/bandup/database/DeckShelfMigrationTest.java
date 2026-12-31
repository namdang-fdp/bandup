package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.database.ModuleMigrations;
import com.bandup.modules.vocabulary.enumType.DeckShelf;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

/** BAND-137 gives the decks written for the library their place in it. */
class DeckShelfMigrationTest {
    private static JdbcTemplate jdbc;

    @BeforeAll
    static void upgrade() throws Exception {
        var database = PostgresTestBase.freshDatabase("deck_shelf");
        Flyway.configure()
                .configuration(
                        ModuleMigrations.flyway(
                                        database,
                                        "vocabulary",
                                        ModuleMigrations.MIGRATION_ROOT + "/vocabulary",
                                        ModuleMigrations.HISTORY_TABLE)
                                .getConfiguration())
                .target("14")
                .load()
                .migrate();
        jdbc = new JdbcTemplate(database);
        deck("library", "Vấn đề xã hội", null, true);
        deck("learner", "Vấn đề xã hội", null, false);
        deck("book", "Công nghệ", "READING", true);
        deck("unknown", "Urban farming", null, true);
        ModuleMigrations.migrate(database, ModuleMigrations.MIGRATION_ROOT, false);
    }

    private static void deck(String name, String title, String kind, boolean sent) {
        var id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO vocabulary.deck"
                        + " (id, owner_id, title, description, kind, intake_item_id, visibility,"
                        + " created_at, updated_at)"
                        + " VALUES (?, uuidv7(), ?, ?, ?, ?, 'PRIVATE', now(), now())",
                id,
                title,
                name,
                kind,
                sent ? UUID.randomUUID() : null);
        jdbc.update(
                "INSERT INTO vocabulary.deck_submission"
                        + " (id, deck_id, number, status, title, kind, item_count, published_at,"
                        + " created_at, updated_at)"
                        + " VALUES (uuidv7(), ?, 1, 'PUBLISHED', ?, ?, 1, now(), now(), now())",
                id,
                title,
                kind);
    }

    private static void assertShelf(String name, String shelf) {
        assertThat(
                        jdbc.queryForMap(
                                """
                                SELECT d.shelf AS deck, s.shelf AS submission
                                FROM vocabulary.deck d
                                JOIN vocabulary.deck_submission s ON s.deck_id = d.id
                                WHERE d.description = ?
                                """,
                                name))
                .as(name)
                .containsEntry("deck", shelf)
                .containsEntry("submission", shelf);
    }

    @Test
    void onlyDecksOfTheLibraryGetAShelf() {
        assertShelf("library", "EXAM_TOPICS");
        assertShelf("learner", null);
        assertShelf("book", null);
        assertShelf("unknown", null);
    }

    @Test
    void theDatabaseKnowsEveryShelf() {
        for (var table : new String[] {"deck", "deck_submission"}) {
            var update =
                    "UPDATE vocabulary." + table + " SET shelf = ? WHERE title = 'Urban farming'";
            for (var shelf : DeckShelf.values()) jdbc.update(update, shelf.name());
            jdbc.update(update, (String) null);
            assertThatThrownBy(() -> jdbc.update(update, "SPORT"))
                    .isInstanceOf(DataIntegrityViolationException.class);
        }
    }
}
