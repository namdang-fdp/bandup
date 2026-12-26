package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

/** What production holds before BAND-102 must still be there for learners afterwards. */
class IntakeTypesMigrationTest {
    private static final UUID OWNER = UUID.randomUUID();
    private static final UUID SHARED = UUID.randomUUID();
    private static final UUID PRIVATE = UUID.randomUUID();
    private static JdbcTemplate jdbc;

    @BeforeAll
    static void upgrade() throws Exception {
        var database = PostgresTestBase.freshDatabase("intake_types");
        Flyway.configure()
                .configuration(
                        ModuleMigrations.flyway(
                                        database,
                                        "vocabulary",
                                        ModuleMigrations.MIGRATION_ROOT + "/vocabulary",
                                        ModuleMigrations.HISTORY_TABLE)
                                .getConfiguration())
                .target("6")
                .load()
                .migrate();
        jdbc = new JdbcTemplate(database);
        deck(SHARED, "PUBLIC", "media/deck-cover/one");
        deck(PRIVATE, "PRIVATE", null);
        jdbc.update(
                """
                INSERT INTO vocabulary.idea_exercise
                  (id, user_id, question_id, target_level, language, answer_text, status, created_at)
                VALUES (uuidv7(), ?, ?::uuid, 'B2', 'vi', 'Hi', 'FAILED', now())
                """,
                OWNER,
                "00000000-0000-7000-8000-000000000701");
        ModuleMigrations.migrate(database, ModuleMigrations.MIGRATION_ROOT, false);
    }

    @Test
    void questionsStayWhereLearnersSeeThem() {
        assertThat(
                        jdbc.queryForList(
                                "SELECT DISTINCT status FROM vocabulary.idea_question",
                                String.class))
                .containsExactly("PUBLISHED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM vocabulary.idea_exercise e"
                                        + " JOIN vocabulary.idea_question q ON q.id = e.question_id",
                                Integer.class))
                .isEqualTo(1);
    }

    private static void deck(UUID id, String visibility, String cover) {
        jdbc.update(
                "INSERT INTO vocabulary.deck"
                        + " (id, owner_id, title, visibility, cover_object_key, created_at, updated_at)"
                        + " VALUES (?, ?, 'Tuần 1', ?, ?, now(), now())",
                id,
                OWNER,
                visibility,
                cover);
        for (int i = 1; i <= 2; i++)
            jdbc.update(
                    "INSERT INTO vocabulary.vocab_item"
                            + " (id, owner_id, deck_id, term, meaning_vi, source, created_at, updated_at)"
                            + " VALUES (uuidv7(), ?, ?, ?, 'nghĩa', 'MANUAL', now(), now())",
                    OWNER,
                    id,
                    "word " + i);
    }

    @Test
    void sharedDecksStayInTheLibrary() {
        var copy = jdbc.queryForMap("SELECT * FROM vocabulary.deck_submission");
        assertThat(copy)
                .containsEntry("deck_id", SHARED)
                .containsEntry("status", "PUBLISHED")
                .containsEntry("title", "Tuần 1")
                .containsEntry("cover_object_key", "media/deck-cover/one")
                .containsEntry("item_count", 2)
                .containsEntry("cover_term", "word 1");
        assertThat(
                        jdbc.queryForList(
                                "SELECT term FROM vocabulary.deck_submission_card ORDER BY id",
                                String.class))
                .containsExactly("word 1", "word 2");
        assertThat(
                        jdbc.queryForList(
                                "SELECT action FROM vocabulary.deck_review ORDER BY id",
                                String.class))
                .containsExactly("SUBMIT", "PUBLISH");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM vocabulary.deck", Integer.class))
                .isEqualTo(2);
    }
}
