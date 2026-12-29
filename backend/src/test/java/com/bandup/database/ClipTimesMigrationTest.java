package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.database.ModuleMigrations;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

/** BAND-109: a clip without times is heard again, and learners keep everything they have. */
class ClipTimesMigrationTest {
    private static final UUID PREPARATION = UUID.randomUUID();
    private JdbcTemplate jdbc;

    @Test
    void onlyAnOpenClipWithoutTimesWaitsAgain() throws Exception {
        var database = PostgresTestBase.freshDatabase("clip_times");
        Flyway.configure()
                .configuration(
                        ModuleMigrations.flyway(
                                        database,
                                        "practice",
                                        ModuleMigrations.MIGRATION_ROOT + "/practice",
                                        ModuleMigrations.HISTORY_TABLE)
                                .getConfiguration())
                .target("11")
                .load()
                .migrate();
        jdbc = new JdbcTemplate(database);
        var untimed = clip("NONE", true);
        var closed = clip("NONE", false);
        var ready = clip("READY", true);
        ModuleMigrations.migrate(database, ModuleMigrations.MIGRATION_ROOT, false);

        assertThat(state(untimed)).startsWith("WAITING 0").doesNotContain(PREPARATION.toString());
        assertThat(state(closed)).isEqualTo("NONE 0 " + PREPARATION);
        assertThat(state(ready)).isEqualTo("READY 0 " + PREPARATION);
        assertThat(
                        jdbc.queryForList(
                                "SELECT translation FROM practice.clip_sentence", String.class))
                .containsExactly("Chào.", "Chào.", "Chào.");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.sentence_practice", Integer.class))
                .isEqualTo(3);
    }

    private String state(UUID clip) {
        return jdbc.queryForObject(
                "SELECT concat_ws(' ', timing, translation_tries, preparation_id) FROM practice.clip WHERE id = ?",
                String.class,
                clip);
    }

    private UUID clip(String timing, boolean open) {
        var id = UUID.randomUUID();
        jdbc.update(
                """
                INSERT INTO practice.clip
                  (id, source_id, source_version, source, media_kind, burned_in_captions,
                   transcript_hash, timing, preparation_id, open, published_at, created_at, updated_at)
                VALUES (?, uuidv7(), now(), 'LESSON', 'AUDIO', false, 'hash', ?, ?, ?, now(), now(), now())
                """,
                id,
                timing,
                PREPARATION,
                open);
        jdbc.update(
                """
                INSERT INTO practice.clip_sentence
                  (id, clip_id, sentence_index, text, word_count, translation, created_at, updated_at)
                VALUES (uuidv7(), ?, 0, 'Hello.', 1, 'Chào.', now(), now())
                """,
                id);
        jdbc.update(
                """
                INSERT INTO practice.sentence_practice
                  (id, user_id, clip_id, sentence_index, kind, last_score, best_score, tries,
                   last_result, created_at, updated_at)
                VALUES (uuidv7(), uuidv7(), ?, 0, 'DICTATION', 50, 50, 1, '{}', now(), now())
                """,
                id);
        return id;
    }
}
