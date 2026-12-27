package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.storage.ObjectStorageTest;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

import java.io.IOException;

class DeckCoverTest extends DeckApiTestBase {
    private String uploaded(String user, String text) throws IOException {
        var body = JSON.createObjectNode().put("contentType", "image/png");
        var reply = call("POST", user, DECKS + "/uploads", body);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return send(reply.data(), text);
    }

    private int save(String user, String deck, String key) {
        var body = JSON.createObjectNode().put("uploadKey", key);
        return call("PUT", user, DECKS + "/" + deck + "/cover", body).status();
    }

    private static ObjectStorageTest.Reply picture(JsonNode deck) throws IOException {
        return ObjectStorageTest.get(deck.path("coverUrl").asString());
    }

    @Test
    void copiesKeepThePictureUntilTheLastDeckWithItIsGone() throws IOException {
        String deck = id(created("reviewer", deck("Chung", "a", "b")));
        assertThat(opened("reviewer", deck).path("coverUrl").isNull()).isTrue();
        assertThat(save("reviewer", deck, uploaded("reviewer", "first"))).isEqualTo(200);
        share("reviewer", deck);

        var link = opened("reviewer", deck);
        assertThat(picture(link).text()).isEqualTo("first");
        for (String path : new String[] {DECKS, "/shared-decks"})
            assertThat(picture(call("GET", "reviewer", path, null).data().get(0)).text())
                    .as(path)
                    .isEqualTo("first");
        assertThat(picture(call("GET", "learner", "/shared-decks/" + deck, null).data()).text())
                .isEqualTo("first");
        var copy = call("POST", "learner", "/shared-decks/" + deck + "/copy", null).data();
        assertThat(picture(copy).text()).isEqualTo("first");

        // Another picture for the original, then none, then no original. The library keeps its own.
        assertThat(save("reviewer", deck, uploaded("reviewer", "second"))).isEqualTo(200);
        var second = opened("reviewer", deck);
        assertThat(picture(second).text()).isEqualTo("second");
        String cover = DECKS + "/" + deck + "/cover";
        for (int i = 0; i < 2; i++)
            assertThat(call("DELETE", "reviewer", cover, null).data().path("coverUrl").isNull())
                    .isTrue();
        assertThat(picture(second).status()).isEqualTo(404);
        assertThat(picture(call("GET", "learner", "/shared-decks/" + deck, null).data()).text())
                .isEqualTo("first");
        call("DELETE", "reviewer", DECKS + "/" + deck, null);
        assertThat(picture(opened("learner", id(copy))).text()).isEqualTo("first");

        call("DELETE", "learner", DECKS + "/" + id(copy), null);
        assertThat(picture(copy).status()).isEqualTo(404);
    }

    @Test
    void thePictureOfASubmissionGoesWithIt() throws IOException {
        String deck = id(created("reviewer", deck("Chung", "a", "b")));
        save("reviewer", deck, uploaded("reviewer", "first"));
        share("reviewer", deck);
        var first = submitted("boss", deck);
        save("reviewer", deck, uploaded("reviewer", "second"));
        submit("reviewer", deck);
        var second = submitted("boss", deck);
        assertThat(picture(second).text()).isEqualTo("second");
        assertThat(picture(first).text()).isEqualTo("first");
        call("DELETE", "reviewer", DECKS + "/" + deck + "/cover", null);
        assertThat(picture(second).text()).as("still waits").isEqualTo("second");

        decide("boss", deck, "publish", second.path("submissionId").asString(), null);
        assertThat(picture(first).status()).isEqualTo(404);
        call("DELETE", "reviewer", DECKS + "/" + deck, null);
        assertThat(picture(second).status()).isEqualTo(404);
    }

    @Test
    void onlyAPublisherSetsThePictureOfAnOwnDeck() throws IOException {
        String learners = id(created("learner", deck("Của tôi", "a", "b")));
        String key = uploaded("reviewer", "picture");
        var type = JSON.createObjectNode().put("contentType", "image/png");
        assertThat(call("POST", "learner", DECKS + "/uploads", type).status()).isEqualTo(403);
        assertThat(save("learner", learners, key)).isEqualTo(403);
        assertThat(call("DELETE", "learner", DECKS + "/" + learners + "/cover", null).status())
                .isEqualTo(403);
        assertThat(save("reviewer", learners, key)).isEqualTo(404);
        assertThat(call("DELETE", "boss", DECKS + "/" + learners + "/cover", null).status())
                .isEqualTo(404);

        String own = id(created("reviewer", deck("Chung", "a", "b")));
        assertThat(save("reviewer", own, uploaded("boss", "not mine"))).isEqualTo(403);
        type.put("contentType", "image/svg+xml");
        assertThat(call("POST", "reviewer", DECKS + "/uploads", type).status()).isEqualTo(400);
        assertThat(opened("reviewer", own).path("coverUrl").isNull()).isTrue();
    }
}
