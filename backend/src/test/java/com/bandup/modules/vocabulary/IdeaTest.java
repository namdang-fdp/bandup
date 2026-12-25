package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.modules.vocabulary.job.IdeaFeedbackJob;
import com.bandup.modules.vocabulary.job.IdeaTimeoutJob;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** From the answer to the card, with the real job server and a stand-in for ai-service. */
@ExtendWith(OutputCaptureExtension.class)
class IdeaTest extends DeckApiTestBase {
    private static final String IDEAS = "/ideas";
    private static final String QUESTION = "00000000-0000-7000-8000-000000000701";
    private static final String OTHER_QUESTION = "00000000-0000-7000-8000-000000000702";
    private static final String ANSWER = "I bring túi vải and I phân loại rác. secret-answer";

    @Autowired IdeaFeedbackJob job;
    @Autowired IdeaTimeoutJob timeout;

    /** Limits count per learner and minute, so every test has its own. */
    private final String learner = "idea-" + UUID.randomUUID();

    @BeforeEach
    void clear() {
        clearIdeas();
        AI.reset();
        AI.answer =
                call ->
                        AiServer.ok(
                                result("túi vải", "a cloth bag", "phân loại rác", "sort waste"));
    }

    /** Nothing may still wait when the next test starts. */
    @AfterEach
    void clearIdeas() {
        jdbc.update("DELETE FROM vocabulary.idea_exercise");
        jdbc.update("DELETE FROM identity.learner_profile");
    }

    private static Map<String, Object> result(String... vietnameseAndEnglish) {
        List<Object> missing = new ArrayList<>();
        List<Object> segments = new ArrayList<>();
        segments.add(segment("I bring ", null, null));
        for (int i = 0; i < vietnameseAndEnglish.length; i += 2) {
            missing.add(
                    Map.of(
                            "vietnamese",
                            vietnameseAndEnglish[i],
                            "english",
                            vietnameseAndEnglish[i + 1]));
            segments.add(segment(vietnameseAndEnglish[i], "GAP", vietnameseAndEnglish[i + 1]));
        }
        var version = Map.of("text", "Text.", "translation", "Bản dịch.", "note", "Ghi chú.");
        var result = new HashMap<String, Object>();
        result.put("promptVersion", 1);
        result.put("praise", "Tốt. secret-praise");
        result.put("segments", segments);
        result.put("sample", version);
        result.put("upgrade", version);
        result.put("missing", missing);
        return result;
    }

    private static Map<String, Object> segment(String text, String kind, String replacement) {
        var segment = new HashMap<String, Object>();
        segment.put("text", text);
        segment.put("kind", kind);
        segment.put("replacement", replacement);
        segment.put("note", null);
        return segment;
    }

    private Reply submit(String user, String question, String answer) {
        return call(
                "POST",
                user,
                IDEAS,
                JSON.createObjectNode()
                        .put("questionId", question)
                        .put("targetLevel", "B2")
                        .put("answer", answer));
    }

    /** Submits, waits for the feedback to end one way or the other, and returns the answer. */
    private JsonNode ended(String question, String answer, String status) {
        var reply = submit(learner, question, answer);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        String id = id(reply.data());
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() -> !idea(id).path("status").asString().equals("SUBMITTED"));
        var idea = idea(id);
        assertThat(idea.path("status").asString()).isEqualTo(status);
        return idea;
    }

    /** Like ended, without the seconds that the job server takes to look for work. */
    private JsonNode run(String question, String answer, String status) {
        var reply = submit(learner, question, answer);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        String id = id(reply.data());
        job.run(UUID.fromString(id));
        var idea = idea(id);
        assertThat(idea.path("status").asString()).isEqualTo(status);
        return idea;
    }

    private JsonNode ready(String question, String answer) {
        return run(question, answer, "FEEDBACK_READY");
    }

    private JsonNode idea(String id) {
        return call("GET", learner, IDEAS + "/" + id, null).data();
    }

    private JsonNode overview() {
        return call("GET", learner, IDEAS, null).data();
    }

    private Reply save(String user, JsonNode idea, int term) {
        return call(
                "POST",
                user,
                IDEAS + "/" + id(idea) + "/terms/" + id(idea.path("terms").get(term)) + "/card",
                null);
    }

    private JsonNode words() {
        return call("GET", learner, IDEAS + "/terms", null).body();
    }

    private String deckOf(JsonNode idea, int term) {
        return idea(id(idea)).path("terms").get(term).path("deckId").asString(null);
    }

    /** As many answers of today as asked for, without waiting for anything. */
    private void answered(String user, int count, String status) {
        jdbc.update(
                "INSERT INTO vocabulary.idea_exercise (id, user_id, question_id, target_level, language, answer_text, status, created_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, ?::uuid, 'B1', 'vi', 'x', ?, now() FROM generate_series(1, ?)",
                userId(user),
                QUESTION,
                status,
                count);
    }

    @Test
    void fillsTheGapsAndKeepsTheWords(CapturedOutput output) {
        var before = overview();
        assertThat(before.path("available").asBoolean()).isTrue();
        assertThat(before.path("leftToday").asInt()).isEqualTo(5);
        assertThat(before.path("questions").size()).isEqualTo(24);
        // No hint or sample before submitting.
        assertThat(before.path("questions").get(0).propertyNames())
                .containsExactlyInAnyOrder("id", "topic", "kind", "promptEn", "promptVi", "latest");
        assertThat(before.path("questions").get(0).path("latest").isNull()).isTrue();

        var submitted = submit(learner, QUESTION, "  " + ANSWER + "\u200b ");
        assertThat(submitted.status()).isEqualTo(202);
        assertThat(submitted.data().path("status").asString()).isEqualTo("SUBMITTED");
        assertThat(submitted.data().path("answer").asString()).isEqualTo(ANSWER);
        assertThat(submitted.data().path("feedback").isNull()).isTrue();
        assertThat(submitted.data().path("terms").size()).isZero();
        String id = id(submitted.data());
        await().atMost(Duration.ofSeconds(60))
                .until(() -> idea(id).path("status").asString().equals("FEEDBACK_READY"));

        var idea = idea(id);
        assertThat(idea.path("upgradeLevel").asString()).isEqualTo("C1");
        assertThat(idea.at("/question/promptVi").asString()).startsWith("Hằng ngày");
        assertThat(idea.at("/feedback/segments/0/kind").isNull()).isTrue();
        assertThat(idea.at("/feedback/segments/1/kind").asString()).isEqualTo("GAP");
        assertThat(idea.at("/feedback/sample/translation").asString()).isEqualTo("Bản dịch.");
        assertThat(
                        idea.path("terms")
                                .valueStream()
                                .map(term -> term.path("suggestedEn").asString()))
                .containsExactly("a cloth bag", "sort waste");
        assertThat(idea.at("/terms/0/deckId").isNull()).isTrue();

        var after = overview();
        assertThat(after.path("leftToday").asInt()).isEqualTo(4);
        assertThat(after.at("/questions/0/latest/id").asString()).isEqualTo(id);
        assertThat(after.at("/questions/0/latest/missingCount").asInt()).isEqualTo(2);

        var sent = AI.calls.getFirst();
        assertThat(sent.path()).isEqualTo("/internal/v1/idea-feedback");
        assertThat(sent.body().path("requestId").asString()).isEqualTo(id);
        assertThat(sent.body().at("/input/question").asString()).startsWith("What do you usually");
        assertThat(sent.body().at("/input/answer").asString()).isEqualTo(ANSWER);
        assertThat(sent.body().at("/input/level").asString()).isEqualTo("B2");
        assertThat(sent.body().at("/input/language").asString()).isEqualTo("vi");
        assertThat(
                        jdbc.queryForMap(
                                "SELECT model, prompt_version, error FROM vocabulary.idea_exercise"))
                .containsEntry("model", "foundry:gpt-5.4-mini")
                .containsEntry("prompt_version", 1)
                .containsEntry("error", null);
        assertThat(output.getAll()).doesNotContain("secret-answer", "secret-praise");

        // Late repeats change nothing.
        job.run(UUID.fromString(id));
        assertThat(AI.calls).hasSize(1);
        assertThat(idea(id)).isEqualTo(idea);
    }

    @Test
    void aLostAnswerIsAskedForAgainWithTheSameRequest() {
        var tries = Collections.synchronizedList(new ArrayList<JsonNode>());
        AI.answer =
                call -> {
                    tries.add(call.body());
                    if (tries.size() > 1) return AiServer.ok(result("túi vải", "a cloth bag"));
                    // Changed between two tries, which must not change the request.
                    jdbc.update(
                            "INSERT INTO identity.learner_profile (user_id, explanation_locale, timezone, created_at, updated_at) VALUES (?::uuid, 'en', 'Asia/Ho_Chi_Minh', now(), now())",
                            userId(learner));
                    return AiServer.error(503, "AI_UNAVAILABLE");
                };
        var idea = ended(QUESTION, ANSWER, "FEEDBACK_READY");
        assertThat(tries).hasSize(2);
        assertThat(tries.get(1)).isEqualTo(tries.get(0));
        // The deck is named in the language that the learner has now.
        save(learner, idea, 0);
        assertThat(opened(learner, deckOf(idea, 0)).path("title").asString())
                .isEqualTo("Missing words");
    }

    @Test
    void aFailureKeepsTheAnswerAndCostsNoUse() {
        AI.answer = call -> AiServer.error(422, "AI_FAILED");
        var failed = ended(QUESTION, ANSWER, "FAILED");
        assertThat(failed.path("answer").asString()).isEqualTo(ANSWER);
        assertThat(failed.path("feedback").isNull()).isTrue();
        assertThat(overview().path("leftToday").asInt()).isEqualTo(5);

        // A word that cannot become a card, and a gap without its English.
        AI.answer = call -> AiServer.ok(result("túi vải", "x".repeat(201)));
        run(QUESTION, ANSWER, "FAILED");
        AI.answer = call -> AiServer.ok(result("túi vải", "\u200b"));
        run(QUESTION, ANSWER, "FAILED");
        assertThat(rows("missing_term")).isZero();
        assertThat(
                        jdbc.queryForList(
                                "SELECT error FROM vocabulary.idea_exercise ORDER BY id",
                                String.class))
                .containsExactly("AI_FAILED", "INVALID_FEEDBACK", "INVALID_FEEDBACK");

        AI.answer = call -> AiServer.ok(result());
        assertThat(ready(QUESTION, ANSWER).path("terms").size()).isZero();
        assertThat(rows("idea_exercise")).isEqualTo(4);
    }

    @Test
    void aHangingAnswerEndsAndItsLateResultIsIgnored() {
        AI.answer =
                call -> {
                    timeout.end();
                    assertThat(
                                    idea(call.body().path("requestId").asString())
                                            .path("status")
                                            .asString())
                            .isEqualTo("SUBMITTED");
                    jdbc.update(
                            "UPDATE vocabulary.idea_exercise SET created_at = now() - interval '7 minutes'");
                    timeout.end();
                    return AiServer.ok(result("túi vải", "a cloth bag"));
                };
        String id = id(ended(QUESTION, ANSWER, "FAILED"));
        await().pollDelay(Duration.ofSeconds(1)).until(() -> true);
        assertThat(idea(id).path("status").asString()).isEqualTo("FAILED");
        assertThat(rows("missing_term")).isZero();
    }

    @Test
    void manyClicksAreOneAnswer() throws Exception {
        List<Callable<Reply>> clicks = new ArrayList<>();
        for (int i = 0; i < 4; i++) clicks.add(() -> submit(learner, QUESTION, ANSWER));
        List<Integer> statuses = new ArrayList<>();
        // Slower than the clicks.
        AI.answer = call -> AiServer.error(503, "AI_UNAVAILABLE");
        try (var pool = Executors.newFixedThreadPool(4)) {
            for (var click : pool.invokeAll(clicks)) statuses.add(click.get().status());
        }
        assertThat(statuses).containsExactlyInAnyOrder(202, 409, 409, 409);
        assertThat(submit(learner, OTHER_QUESTION, ANSWER).error()).isEqualTo("IDEA_IN_PROGRESS");
        assertThat(rows("idea_exercise")).isEqualTo(1);
    }

    @Test
    void theDayHasALimitForOneAndForAll() {
        answered(learner, 5, "FAILED");
        answered(learner, 4, "FEEDBACK_READY");
        assertThat(overview().path("leftToday").asInt()).isEqualTo(1);
        answered(learner, 1, "FEEDBACK_READY");
        assertThat(submit(learner, QUESTION, ANSWER).error()).isEqualTo("IDEA_LIMIT_REACHED");

        jdbc.update(
                "UPDATE vocabulary.idea_exercise SET created_at = created_at - interval '1 day'");
        assertThat(overview().path("leftToday").asInt()).isEqualTo(5);
        answered("somebody", 60, "FAILED");
        assertThat(overview().path("leftToday").asInt()).isZero();
        assertThat(submit(learner, QUESTION, ANSWER).error()).isEqualTo("IDEA_SOLD_OUT");
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void refusesWhatIsNoAnswer() {
        for (String text : List.of("", " \u200b ", "...! 123", "x".repeat(1501), "a\0b"))
            assertThat(submit(learner, QUESTION, text).status()).as(text).isEqualTo(400);
        assertThat(submit(learner, unknownId(), ANSWER).status()).isEqualTo(404);
        assertThat(
                        call(
                                        "POST",
                                        learner,
                                        IDEAS,
                                        JSON.createObjectNode()
                                                .put("questionId", QUESTION)
                                                .put("targetLevel", "C2")
                                                .put("answer", ANSWER))
                                .status())
                .isEqualTo(400);
        assertThat(rows("idea_exercise")).isZero();
    }

    @Test
    void onlyItsLearnerSeesAnAnswer() {
        var idea = ready(QUESTION, ANSWER);
        for (String user : OTHERS) {
            assertThat(call("GET", user, IDEAS + "/" + id(idea), null).status()).isEqualTo(404);
            assertThat(save(user, idea, 0).status()).isEqualTo(404);
            assertThat(call("GET", user, IDEAS + "/terms", null).data().size()).isZero();
            assertThat(call("GET", user, IDEAS, null).data().at("/questions/0/latest").isNull())
                    .isTrue();
        }
        assertThat(rows("vocab_item")).isZero();
        assertThat(submit(null, QUESTION, ANSWER).status()).isEqualTo(401);
        for (String path : List.of("", "/terms", "/" + id(idea)))
            assertThat(call("GET", null, IDEAS + path, null).status()).isEqualTo(401);
        assertThat(save(null, idea, 0).status()).isEqualTo(401);
        // A word of another answer.
        var other = ready(OTHER_QUESTION, ANSWER);
        assertThat(
                        call(
                                        "POST",
                                        learner,
                                        IDEAS
                                                + "/"
                                                + id(idea)
                                                + "/terms/"
                                                + other.at("/terms/0/id").asString()
                                                + "/card",
                                        null)
                                .status())
                .isEqualTo(404);
    }

    @Test
    void storesTextThatLooksLikeCodeAsText() {
        String attack = "<img src=x onerror=alert(1)> [link](javascript:alert(1)) túi vải";
        AI.answer = call -> AiServer.ok(result("túi vải", "<b>a bag</b>"));
        var idea = ready(QUESTION, attack);
        assertThat(idea.path("answer").asString()).isEqualTo(attack);
        assertThat(idea.at("/terms/0/suggestedEn").asString()).isEqualTo("<b>a bag</b>");
    }

    @Test
    void savedWordsBecomeCardsOfOneDeck() throws Exception {
        var idea = ready(QUESTION, ANSWER);
        List<Callable<Reply>> clicks = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            int term = i % 2;
            clicks.add(() -> save(learner, idea, term));
        }
        try (var pool = Executors.newFixedThreadPool(6)) {
            for (var click : pool.invokeAll(clicks))
                assertThat(click.get().status()).isEqualTo(200);
        }
        String deck = deckOf(idea, 0);
        assertThat(deckOf(idea, 1)).isEqualTo(deck);
        var opened = opened(learner, deck);
        assertThat(opened.path("title").asString()).isEqualTo("Từ còn thiếu");
        assertThat(terms(opened)).containsExactlyInAnyOrder("a cloth bag", "sort waste");
        assertThat(opened.at("/items/0/reviews").size()).isEqualTo(2);
        assertThat(
                        jdbc.queryForList(
                                "SELECT DISTINCT source FROM vocabulary.vocab_item", String.class))
                .containsExactly("PHRASE_SAVED");
        // The schedule of BAND-65 picks them up.
        assertThat(call("GET", learner, "/reviews/today", null).data().at("/0/newCount").asInt())
                .isEqualTo(2);

        // Missed again, next to a new word: no second card, and the same deck.
        AI.answer =
                call -> AiServer.ok(result("Túi vải", "A cloth bag", "khí thải", "exhaust fumes"));
        var second = ready(OTHER_QUESTION, "Túi vải, khí thải, and I sort waste.");
        assertThat(second.at("/terms/0/deckId").asString()).isEqualTo(deck);
        assertThat(second.path("reused").toString()).isEqualTo("[\"sort waste\"]");
        save(learner, second, 1);
        assertThat(deckOf(second, 1)).isEqualTo(deck);
        assertThat(rows("vocab_item")).isEqualTo(3);

        var words = words();
        assertThat(words.at("/meta/total").asInt()).isEqualTo(3);
        assertThat(words.path("data").valueStream().map(word -> word.path("termVi").asString()))
                .containsExactly("khí thải", "Túi vải", "phân loại rác");
    }

    @Test
    void deletingACardOrItsDeckOnlyMakesTheWordUnsaved() {
        var idea = ready(QUESTION, ANSWER);
        save(learner, idea, 0);
        save(learner, idea, 1);
        String deck = deckOf(idea, 0);
        var first = opened(learner, deck).path("items").get(0);
        assertThat(
                        call("DELETE", learner, DECKS + "/" + deck + "/items/" + id(first), null)
                                .status())
                .isEqualTo(200);
        assertThat(deckOf(idea, 0)).isNull();
        assertThat(deckOf(idea, 1)).isEqualTo(deck);

        assertThat(call("DELETE", learner, DECKS + "/" + deck, null).status()).isEqualTo(200);
        assertThat(deckOf(idea, 1)).isNull();
        assertThat(rows("missing_term")).isEqualTo(2);
        assertThat(words().at("/data/0/deckId").isNull()).isTrue();

        // Saving again starts a new deck.
        assertThat(save(learner, idea, 1).status()).isEqualTo(200);
        assertThat(deckOf(idea, 1)).isNotNull().isNotEqualTo(deck);
    }

    @Test
    void aFullDeckIsFollowedByANewOne() {
        var idea = ready(QUESTION, ANSWER);
        save(learner, idea, 0);
        String full = deckOf(idea, 0);
        jdbc.update(
                "INSERT INTO vocabulary.vocab_item (id, owner_id, deck_id, term, meaning_vi, source, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, ?::uuid, 'x', 'y', 'MANUAL', now(), now() FROM generate_series(1, 499)",
                userId(learner),
                full);
        assertThat(save(learner, idea, 1).status()).isEqualTo(200);
        assertThat(deckOf(idea, 1)).isNotEqualTo(full);
        assertThat(deckOf(idea, 0)).isEqualTo(full);
    }
}
