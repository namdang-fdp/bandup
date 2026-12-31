package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.UUID;

/** Decks and the readings their words come from. */
abstract class ReadingApiTestBase extends DeckApiTestBase {
    static final String ATTEMPTS = "/attempts";
    static final String PASSAGE_1 = "READING_PASSAGE_1";
    static final String TITLE = "Harbour Book 1";

    /** Own text. Without Markdown it is {@link #TEXT}. */
    private static final String MARKDOWN =
            "# The Harbour\n\nChildren fish from the **harbour wall**. The tide turns twice a day.\n\nSailors trust the tide.";

    static final String TEXT =
            "The Harbour\nChildren fish from the harbour wall. The tide turns twice a day.\nSailors trust the tide.";

    @BeforeEach
    void clearReadings() {
        for (String table :
                List.of("mock_exam_run", "score_result", "answer", "attempt_section", "attempt"))
            jdbc.update("DELETE FROM practice." + table);
        jdbc.update("DELETE FROM vocabulary.saved_word");
        jdbc.update("DELETE FROM vocabulary.dictionary_word");
        AI.reset();
    }

    static ObjectNode reading(String title) {
        var request =
                json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.SKILL, Skill.READING)));
        request.put("title", title);
        for (var section : request.path("sections"))
            ((ObjectNode) section.path("content")).put("passage", MARKDOWN);
        return request;
    }

    String published(String title) {
        return stored(reading(title), "PUBLISHED");
    }

    /** A published version that takes the place of {@code old}. */
    String revised(String old, String title) {
        String next = published(title);
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", old);
        jdbc.update(
                "UPDATE content.test SET derived_from_test_id = ?::uuid WHERE id = ?::uuid",
                old,
                next);
        return next;
    }

    String section(String testId, String partCode) {
        return content.outline(UUID.fromString(testId)).sections().stream()
                .filter(section -> section.partCode().equals(partCode))
                .findFirst()
                .orElseThrow()
                .id()
                .toString();
    }

    String started(String user, String testId) {
        var request = JSON.createObjectNode().put("testId", testId);
        request.putArray("sectionIds").add(section(testId, PASSAGE_1));
        var reply = call("POST", user, ATTEMPTS, request);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return id(reply.data());
    }

    static ObjectNode word(String text, int start) {
        return JSON.createObjectNode()
                .put("text", text)
                .put("sentence", "Sentence of " + text + ".")
                .put("start", start);
    }

    /** The first place the passage has it. */
    static ObjectNode word(String text) {
        return word(text, TEXT.indexOf(text));
    }

    void mark(String user, String attempt, String testId, ObjectNode marks) {
        var reply =
                call(
                        "PUT",
                        user,
                        ATTEMPTS
                                + "/"
                                + attempt
                                + "/sections/"
                                + section(testId, PASSAGE_1)
                                + "/marks",
                        marks.put("revision", 0));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    void handIn(String user, String attempt) {
        var reply = call("POST", user, ATTEMPTS + "/" + attempt + "/submit", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    String handedIn(String user, String testId, ObjectNode... words) {
        String attempt = started(user, testId);
        var marks = JSON.createObjectNode();
        marks.set("words", JSON.valueToTree(words));
        mark(user, attempt, testId, marks);
        handIn(user, attempt);
        return attempt;
    }

    /** Puts a word in the dictionary. */
    void explain(String term, String ipa, String base, String... partsAndMeanings) {
        var senses = JSON.createArrayNode();
        for (int i = 0; i < partsAndMeanings.length; i += 2)
            senses.addObject()
                    .put("partOfSpeech", partsAndMeanings[i])
                    .put("meaningVi", partsAndMeanings[i + 1]);
        jdbc.update(
                "INSERT INTO vocabulary.dictionary_word (term, ipa, base, senses) VALUES (?, ?, ?, ?::jsonb)",
                term,
                ipa,
                base,
                senses.toString());
    }

    /** With one meaning. */
    void explain(String term, String meaning) {
        explain(term, null, null, "noun", meaning);
    }

    ObjectNode readingDeck(String title, String source, String... frontsAndBacks) {
        return deck(title, frontsAndBacks).put("kind", "READING").put("source", source);
    }

    /** A deck in the library that belongs to the first passage. */
    String sharedFor(String testId, String... frontsAndBacks) {
        var deck = deck("Harbour words", frontsAndBacks);
        deck.put("testId", testId).put("partCode", PASSAGE_1);
        String id = id(created("reviewer", deck));
        share("reviewer", id);
        return id;
    }

    /** As if the learner had answered these words right the last time. */
    void knows(String user, String... terms) {
        for (String term : terms)
            jdbc.update(
                    "UPDATE vocabulary.review_state SET state = 'REVIEW' WHERE vocab_item_id IN"
                            + " (SELECT id FROM vocabulary.vocab_item WHERE owner_id = ?::uuid AND term = ?)",
                    userId(user),
                    term);
    }

    Reply words(String user, String attempt) {
        return call("GET", user, ATTEMPTS + "/" + attempt + "/words", null);
    }

    JsonNode wordsOf(String user, String attempt) {
        var reply = words(user, attempt);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }
}
