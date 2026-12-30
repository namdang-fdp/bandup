package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.infrastructure.database.ModuleMigrations;
import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckTopic;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

/** BAND-129 takes the book out of the names of decks, whether a reviewer saw them yet or not. */
class DeckNamesMigrationTest {
    private static JdbcTemplate jdbc;

    @BeforeAll
    static void upgrade() throws Exception {
        var database = PostgresTestBase.freshDatabase("deck_names");
        Flyway.configure()
                .configuration(
                        ModuleMigrations.flyway(
                                        database,
                                        "vocabulary",
                                        ModuleMigrations.MIGRATION_ROOT + "/vocabulary",
                                        ModuleMigrations.HISTORY_TABLE)
                                .getConfiguration())
                .target("9")
                .load()
                .migrate();
        jdbc = new JdbcTemplate(database);
        deck("Cambridge 18 Test 1 – P1: Urban farming", "PUBLISHED");
        deck("Cambridge 17 Test 1 – P2: Stadiums: past, present and future", "IN_REVIEW");
        deck("Cambridge 17 Test 4 – Cụm từ cho Viết và Nói", "IN_REVIEW");
        deck("Cambridge 18 Test 4 – Paraphrase", "ARCHIVED");
        deck("VSTEP Collection Đề 5 – P3: Women’s suffrage", "PUBLISHED");
        deck("VSTEP Collection Đề 9 – P4: Something new", null);
        for (var other :
                new String[] {
                    "Môi trường",
                    "Cambridge 18 Test 1",
                    "Cambridge 18 Test 1 - P1: Urban farming",
                    "My Cambridge 18 Test 1 – P1: Urban farming",
                    "Cambridge 18 Test 1 – P1: ",
                    "Cambridge 19 Test 1 – Paraphrase",
                    "Urban farming"
                }) deck(other, "PUBLISHED");
        ModuleMigrations.migrate(database, ModuleMigrations.MIGRATION_ROOT, false);
    }

    private static void deck(String title, String status) {
        var id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO vocabulary.deck"
                        + " (id, owner_id, title, description, visibility, created_at, updated_at)"
                        + " VALUES (?, uuidv7(), ?, ?, 'PRIVATE', now(), now())",
                id,
                title,
                title);
        if (status != null)
            jdbc.update(
                    "INSERT INTO vocabulary.deck_submission"
                            + " (id, deck_id, number, status, title, item_count, published_at,"
                            + " created_at, updated_at)"
                            + " VALUES (uuidv7(), ?, 1, ?, ?, 1,"
                            + " CASE WHEN ? = 'IN_REVIEW' THEN NULL ELSE now() END, now(), now())",
                    id,
                    status,
                    title,
                    status);
    }

    /** The deck and its submission. The description still has the name from before. */
    private static void assertBecame(
            String before, String title, String source, String kind, String topic) {
        var rows =
                jdbc.queryForList(
                        """
                        SELECT title, source, kind, topic FROM vocabulary.deck WHERE description = ?
                        UNION ALL
                        SELECT s.title, s.source, s.kind, s.topic
                        FROM vocabulary.deck_submission s
                        JOIN vocabulary.deck d ON d.id = s.deck_id WHERE d.description = ?
                        """,
                        before,
                        before);
        assertThat(rows).as(before).isNotEmpty();
        assertThat(rows)
                .as(before)
                .allSatisfy(row ->
                        assertThat(row)
                                .containsEntry("title", title)
                                .containsEntry("source", source)
                                .containsEntry("kind", kind)
                                .containsEntry("topic", topic));
    }

    @Test
    void namesFromBooksSayWhatTheWordsAreAbout() {
        assertBecame(
                "Cambridge 18 Test 1 – P1: Urban farming",
                "Urban farming",
                "Cambridge 18 Test 1 – P1",
                "READING",
                "ENVIRONMENT");
        assertBecame(
                "Cambridge 17 Test 1 – P2: Stadiums: past, present and future",
                "Stadiums: past, present and future",
                "Cambridge 17 Test 1 – P2",
                "READING",
                "CULTURE");
        assertBecame(
                "Cambridge 17 Test 4 – Cụm từ cho Viết và Nói",
                "Y học thay thế, quản lý thời gian",
                "Cambridge 17 Test 4",
                "COLLOCATION",
                null);
        assertBecame(
                "Cambridge 18 Test 4 – Paraphrase",
                "Mái nhà xanh, tư duy phát triển, Wegener",
                "Cambridge 18 Test 4",
                "PARAPHRASE",
                null);
        assertBecame(
                "VSTEP Collection Đề 5 – P3: Women’s suffrage",
                "Women’s suffrage",
                "VSTEP Collection Đề 5 – P3",
                "READING",
                "HISTORY");
        assertBecame(
                "VSTEP Collection Đề 9 – P4: Something new",
                "Something new",
                "VSTEP Collection Đề 9 – P4",
                "READING",
                null);
    }

    @Test
    void anyOtherNameStays() {
        for (var title :
                jdbc.queryForList(
                        "SELECT description FROM vocabulary.deck WHERE kind IS NULL", String.class))
            assertBecame(title, title, null, null, null);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM vocabulary.deck WHERE kind IS NULL",
                                Integer.class))
                .isEqualTo(7);
    }

    @Test
    void theDatabaseKnowsEveryKindAndTopic() {
        for (var table : new String[] {"deck", "deck_submission"}) {
            var update = "UPDATE vocabulary." + table + " SET %s = ? WHERE title = 'Môi trường'";
            for (var kind : DeckKind.values()) jdbc.update(update.formatted("kind"), kind.name());
            for (var topic : DeckTopic.values())
                jdbc.update(update.formatted("topic"), topic.name());
            jdbc.update(
                    "UPDATE vocabulary."
                            + table
                            + " SET kind = NULL, topic = NULL WHERE title = 'Môi trường'");
            for (var column : new String[] {"kind", "topic"})
                assertThatThrownBy(() -> jdbc.update(update.formatted(column), "SPORT"))
                        .isInstanceOf(DataIntegrityViolationException.class);
        }
    }
}
