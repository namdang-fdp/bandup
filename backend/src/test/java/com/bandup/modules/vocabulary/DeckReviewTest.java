package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.vocabulary.service.DeckFlagService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.List;

/** The way of a deck into the library: "learner" owns it, "reviewer" and "boss" decide. */
class DeckReviewTest extends DeckApiTestBase {
    private static final String HTML = "<img src=x onerror=alert(1)>";

    @Autowired DeckFlagService flags;

    private String waiting(String title, String... cards) {
        String deck = id(created("learner", deck(title, cards)));
        assertThat(submit("learner", deck).status()).isEqualTo(200);
        return deck;
    }

    private String submission(String deck) {
        return submitted("reviewer", deck).path("submissionId").asString();
    }

    private JsonNode library(String deck) {
        return call("GET", "stranger", "/shared-decks/" + deck, null).data();
    }

    private List<String> steps(String deck) {
        return call("GET", "learner", DECKS + "/" + deck + "/reviews", null)
                .data()
                .valueStream()
                .map(step -> step.path("action").asString())
                .toList();
    }

    private static String code(Reply reply) {
        return reply.body().at("/error/code").asString("");
    }

    @Test
    void learnersSeeExactlyWhatTheReviewerRead() {
        String deck = waiting("Chương 1", "commute", "đi lại");
        String read = submission(deck);
        // Between reading and publishing, the owner changes everything.
        var item = opened("learner", deck).at("/items/0/id").asString();
        call("PUT", "learner", DECKS + "/" + deck + "/items/" + item, card("rude", "thô"));
        call("PUT", "learner", DECKS + "/" + deck, JSON.createObjectNode().put("title", "Khác"));
        assertThat(submitted("reviewer", deck).path("title").asString()).isEqualTo("Chương 1");

        assertThat(decide("reviewer", deck, "publish", read, null).status()).isEqualTo(200);
        assertThat(terms(library(deck))).containsExactly("commute");
        assertThat(library(deck).path("title").asString()).isEqualTo("Chương 1");

        // Sent again, the old copy stays until the new one is approved.
        assertThat(submit("learner", deck).status()).isEqualTo(200);
        assertThat(opened("learner", deck).path("inReview").asBoolean()).isTrue();
        assertThat(terms(library(deck))).containsExactly("commute");
        String next = submission(deck);
        assertThat(code(decide("reviewer", deck, "publish", read, null)))
                .isEqualTo("DECK_OUTDATED");
        assertThat(decide("reviewer", deck, "publish", next, null).status()).isEqualTo(200);
        assertThat(terms(library(deck))).containsExactly("rude");
        assertThat(call("GET", "stranger", "/shared-decks", null).data()).hasSize(1);
        assertThat(steps(deck)).containsExactly("SUBMIT", "PUBLISH", "SUBMIT", "PUBLISH");
        assertThat(rows("deck_submission")).isEqualTo(1);
        assertThat(rows("deck_submission_card")).isEqualTo(1);
    }

    @Test
    void aReturnedDeckSaysWhyAndCanComeBack() {
        String deck = waiting("Chương 1", "a", "b");
        assertThat(call("GET", "reviewer", "/admin/decks", null).data()).hasSize(1);
        assertThat(code(submit("learner", deck))).isEqualTo("DECK_IN_REVIEW");
        assertThat(decide("reviewer", deck, "return", submission(deck), " ").status())
                .isEqualTo(400);
        assertThat(decide("reviewer", deck, "return", submission(deck), "Thiếu ví dụ").status())
                .isEqualTo(200);
        assertThat(call("GET", "reviewer", "/admin/decks", null).data()).isEmpty();
        var history = call("GET", "learner", DECKS + "/" + deck + "/reviews", null);
        assertThat(history.data().at("/1/note").asString()).isEqualTo("Thiếu ví dụ");
        assertThat(history.data().at("/1/actorName").isNull()).isTrue();
        assertThat(call("GET", "stranger", "/shared-decks/" + deck, null).status()).isEqualTo(404);
        assertThat(call("GET", "reviewer", "/admin/decks/" + deck, null).status()).isEqualTo(404);

        assertThat(submit("learner", deck).status()).isEqualTo(200);
        assertThat(submitted("reviewer", deck).at("/history/1/actorName").asString())
                .isEqualTo("reviewer");
        assertThat(call("POST", "learner", DECKS + "/" + deck + "/withdraw", null).status())
                .isEqualTo(200);
        assertThat(code(call("POST", "learner", DECKS + "/" + deck + "/withdraw", null)))
                .isEqualTo("DECK_NOT_IN_REVIEW");
        assertThat(steps(deck)).containsExactly("SUBMIT", "REQUEST_CHANGES", "SUBMIT", "WITHDRAW");
        assertThat(rows("deck_submission")).isZero();
    }

    @Test
    void nobodyPublishesTheirOwnDeckExceptAdministrators() {
        String own = id(created("reviewer", deck("Của tôi", "a", "b")));
        submit("reviewer", own);
        var seen = submitted("reviewer", own);
        assertThat(seen.path("own").asBoolean()).isTrue();
        String read = seen.path("submissionId").asString();
        assertThat(code(decide("reviewer", own, "publish", read, null))).isEqualTo("OWN_DECK");

        String boss = id(created("boss", deck("Của sếp", "c", "d")));
        submit("boss", boss);
        assertThat(
                        decide(
                                        "boss",
                                        boss,
                                        "publish",
                                        submitted("boss", boss).path("submissionId").asString(),
                                        null)
                                .status())
                .isEqualTo(200);
    }

    @Test
    void aPrivateDeckStaysUnknown() {
        String deck = id(created("learner", deck("Bí mật", "secret", "bí mật")));
        for (String user : OTHERS) {
            assertThat(submit(user, deck).status()).isEqualTo(404);
            assertThat(call("GET", user, DECKS + "/" + deck + "/reviews", null).status())
                    .isEqualTo(404);
        }
        for (String user : List.of("reviewer", "boss"))
            assertThat(call("GET", user, "/admin/decks/" + deck, null).status()).isEqualTo(404);
        String waiting = waiting("Chờ", "a", "b");
        assertThat(call("GET", "stranger", "/shared-decks", null).data()).isEmpty();
        assertThat(call("GET", "stranger", "/shared-decks/" + waiting, null).status())
                .isEqualTo(404);
        for (String path : List.of("/admin/decks", "/admin/decks/" + waiting, "/admin/deck-flags"))
            assertThat(call("GET", "learner", path, null).status()).as(path).isEqualTo(403);
        for (String action : List.of("publish", "return", "archive"))
            assertThat(decide("learner", waiting, action, submission(waiting), "x").status())
                    .as(action)
                    .isEqualTo(403);
        assertThat(code(submit("learner", id(created("learner", deck("Trống"))))))
                .isEqualTo("DECK_EMPTY");
    }

    @Test
    void theReviewerSeesDecksWithTheSameWords() {
        String first = waiting("Bộ gốc", "One", "một", "two", "hai", "three", "ba");
        decide("reviewer", first, "publish", submission(first), null);
        String copy = waiting("Bộ chép", "one", "1", "TWO", "2", "four", "4");
        var found = submitted("reviewer", copy).path("copies");
        assertThat(found).hasSize(1);
        assertThat(found.at("/0/title").asString()).isEqualTo("Bộ gốc");
        assertThat(found.at("/0/same").asInt()).isEqualTo(2);
        assertThat(found.at("/0/total").asInt()).isEqualTo(3);
        String half = waiting("Một nửa", "one", "1", "five", "5");
        assertThat(submitted("reviewer", half).path("copies")).isEmpty();
        submit("learner", first);
        assertThat(submitted("reviewer", first).path("copies")).as("itself").isEmpty();
    }

    @Test
    void learnersReportADeckWithoutTheOwnerKnowing() {
        String deck = waiting("Chung", "a", "b");
        var report = JSON.createObjectNode().put("reason", "COPYRIGHT").put("note", HTML);
        String path = "/shared-decks/" + deck + "/flags";
        assertThat(call("POST", "stranger", path, report).status()).isEqualTo(404);
        decide("reviewer", deck, "publish", submission(deck), null);
        for (int i = 0; i < 2; i++)
            assertThat(call("POST", "stranger", path, report).status()).isEqualTo(201);
        assertThat(rows("deck_flag")).isEqualTo(1);
        call("POST", "stranger", path, JSON.createObjectNode().put("reason", "TYPO"));

        var open = call("GET", "reviewer", "/admin/deck-flags", null);
        assertThat(open.data()).hasSize(2);
        assertThat(open.data().at("/0/reason").asString()).isEqualTo("COPYRIGHT");
        assertThat(open.data().at("/0/note").asString()).isEqualTo(HTML);
        assertThat(open.body().toString()).doesNotContain(userId("stranger"));
        assertThat(opened("learner", deck).toString()).doesNotContain("COPYRIGHT");

        // Still readable for reviewers after it was taken down.
        decide("reviewer", deck, "archive", null, "Chép sách");
        assertThat(call("GET", "stranger", "/shared-decks/" + deck, null).status()).isEqualTo(404);
        open = call("GET", "reviewer", "/admin/deck-flags", null);
        assertThat(open.data().at("/0/deckStatus").asString()).isEqualTo("ARCHIVED");
        assertThat(submitted("reviewer", deck).path("shared").asBoolean()).isFalse();
        String flag = "/admin/deck-flags/" + open.data().at("/0/id").asString();
        assertThat(call("POST", "reviewer", flag + "/resolve", null).status()).isEqualTo(200);
        assertThat(code(call("POST", "reviewer", flag + "/dismiss", null)))
                .isEqualTo("DECK_FLAG_CLOSED");
    }

    @Test
    void staffReadNoReportsAboutTheirOwnDeck() {
        String deck = id(created("reviewer", deck("Của tôi", "a", "b")));
        share("reviewer", deck);
        call(
                "POST",
                "stranger",
                "/shared-decks/" + deck + "/flags",
                JSON.createObjectNode().put("reason", "TYPO").put("note", "secret note"));
        var open = call("GET", "reviewer", "/admin/deck-flags", null);
        assertThat(open.data().at("/0/own").asBoolean()).isTrue();
        assertThat(open.body().toString()).doesNotContain("secret note");
        String flag = "/admin/deck-flags/" + open.data().at("/0/id").asString();
        assertThat(code(call("POST", "reviewer", flag + "/resolve", null)))
                .isEqualTo("OWN_DECK_FLAG");
        assertThat(call("POST", "boss", flag + "/dismiss", null).status()).isEqualTo(200);
    }

    @Test
    void closedReportsForgetTheirReporterAfterNinetyDays() {
        String deck = id(created("learner", deck("Chung", "a", "b")));
        share("learner", deck);
        String path = "/shared-decks/" + deck + "/flags";
        for (String reason : List.of("TYPO", "COPYRIGHT"))
            call("POST", "stranger", path, JSON.createObjectNode().put("reason", reason));
        jdbc.update(
                "UPDATE vocabulary.deck_flag SET status = 'DISMISSED', resolved_at = now() - interval '91 days' WHERE reason = 'TYPO'");
        flags.forgetReporters(Instant.now());
        assertThat(
                        jdbc.queryForList(
                                "SELECT reason FROM vocabulary.deck_flag WHERE reporter_id IS NULL",
                                String.class))
                .containsExactly("TYPO");
    }

    @Test
    void sharedDecksDoNotFillTheHundred() {
        String shared = id(created("learner", deck("Chung", "a", "b")));
        share("learner", shared);
        jdbc.update(
                """
                INSERT INTO vocabulary.deck (id, owner_id, title, visibility, created_at, updated_at)
                SELECT gen_random_uuid(), CAST(? AS uuid), 'x', 'PRIVATE', now(), now()
                FROM generate_series(1, 99)
                """,
                userId("learner"));
        created("learner", deck("Bộ thứ 100"));
        assertThat(code(call("POST", "learner", DECKS, deck("Bộ thứ 101"))))
                .isEqualTo("TOO_MANY_DECKS");
    }
}
