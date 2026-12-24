package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class VocabItemTest extends DeckApiTestBase {
    private static String cards(JsonNode deck) {
        return DECKS + "/" + id(deck) + "/items";
    }

    private static ObjectNode batch(JsonNode... cards) {
        var request = JSON.createObjectNode();
        request.putArray("items").addAll(Arrays.asList(cards));
        return request;
    }

    private Reply add(String user, JsonNode deck, JsonNode... cards) {
        return call("POST", user, cards(deck), batch(cards));
    }

    @Test
    void addsEditsAndDeletes() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var added =
                add(
                        "learner",
                        deck,
                        card("take up", "bắt đầu").put("exampleEn", "I took up yoga."),
                        card("affordable", "giá phải chăng"));
        assertThat(added.status()).isEqualTo(201);
        assertThat(added.data()).hasSize(2);
        var before = opened("learner", id(deck));
        assertThat(terms(before)).containsExactly("commute", "take up", "affordable");
        assertThat(before.at("/items/1")).isEqualTo(added.data().get(0));
        assertThat(before.at("/items/1/exampleEn").asString()).isEqualTo("I took up yoga.");

        String second = cards(deck) + "/" + id(added.data().get(0));
        var edited = call("PUT", "learner", second, card("take up", "bắt đầu một sở thích"));
        assertThat(edited.status()).isEqualTo(200);
        var after = opened("learner", id(deck));
        assertThat(after.at("/items/1")).isEqualTo(edited.data());
        assertThat(id(edited.data())).isEqualTo(id(added.data().get(0)));
        assertThat(edited.data().path("meaningVi").asString()).isEqualTo("bắt đầu một sở thích");
        assertThat(edited.data().path("exampleEn").isNull()).isTrue();
        assertThat(after.at("/items/0")).isEqualTo(before.at("/items/0"));
        assertThat(after.at("/items/2")).isEqualTo(before.at("/items/2"));

        assertThat(call("DELETE", "learner", second, null).status()).isEqualTo(200);
        assertThat(terms(opened("learner", id(deck)))).containsExactly("commute", "affordable");
        assertThat(call("DELETE", "learner", second, null).status()).isEqualTo(404);
    }

    @Test
    void strangersCannotTouchCards() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        String unknown = DECKS + "/" + unknownId() + "/items";
        String item = "/" + id(deck.at("/items/0"));
        var card = card("hacked", "bị sửa");
        for (String user : OTHERS) {
            var add = add(user, deck, card);
            var edit = call("PUT", user, cards(deck) + item, card);
            var delete = call("DELETE", user, cards(deck) + item, null);
            assertThat(List.of(add.status(), edit.status(), delete.status())).containsOnly(404);
            assertThat(add.body()).isEqualTo(call("POST", user, unknown, batch(card)).body());
            assertThat(edit.body()).isEqualTo(call("PUT", user, unknown + item, card).body());
            assertThat(delete.body()).isEqualTo(call("DELETE", user, unknown + item, null).body());
        }
        assertThat(add(null, deck, card).status()).isEqualTo(401);
        assertThat(call("PUT", null, cards(deck) + item, card).status()).isEqualTo(401);
        assertThat(call("DELETE", null, cards(deck) + item, null).status()).isEqualTo(401);
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
    }

    @Test
    void aCardBelongsToItsDeck() {
        var deck = created("learner", deck("A", "commute", "đi lại"));
        var other = created("learner", deck("B"));
        String path = cards(other) + "/" + id(deck.at("/items/0"));
        assertThat(call("PUT", "learner", path, card("moved", "đã dời")).status()).isEqualTo(404);
        assertThat(call("DELETE", "learner", path, null).status()).isEqualTo(404);
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
    }

    @Test
    void refusesABadBatch() {
        var deck = created("learner", deck("Mine", "commute", "đi lại"));
        var good = card("good", "tốt");
        for (var request :
                List.of(
                        batch(),
                        JSON.createObjectNode(),
                        batch(good, null),
                        batch(good, JSON.createObjectNode().put("term", "no meaning")),
                        batch(Collections.nCopies(501, good).toArray(JsonNode[]::new)))) {
            var reply = call("POST", "learner", cards(deck), request);
            assertThat(reply.status()).isEqualTo(400);
            assertThat(reply.error()).isEqualTo("INVALID_REQUEST");
        }
        var edit = cards(deck) + "/" + id(deck.at("/items/0"));
        assertThat(call("PUT", "learner", edit, card("x", " ")).status()).isEqualTo(400);
        assertThat(opened("learner", id(deck))).isEqualTo(deck);
    }

    @Test
    void stopsAtFiveHundredCards() {
        var deck = created("learner", deck("Almost full", 499));
        var refused = add("learner", deck, card("a", "b"), card("c", "d"));
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("DECK_FULL");
        assertThat(rows("vocab_item")).isEqualTo(499);
        assertThat(add("learner", deck, card("a", "b")).status()).isEqualTo(201);
        assertThat(add("learner", deck, card("c", "d")).error()).isEqualTo("DECK_FULL");
    }

    @Test
    void parallelAddsKeepTheLimit() throws Exception {
        var deck = created("learner", deck("Almost full", 495));
        Callable<Reply> call = () -> add("learner", deck, card("a", "b"));
        int added = 0;
        try (var pool = Executors.newFixedThreadPool(10)) {
            for (var future : pool.invokeAll(Collections.nCopies(10, call))) {
                var reply = future.get();
                if (reply.status() == 201) added++;
                else assertThat(reply.error()).isEqualTo("DECK_FULL");
            }
        }
        assertThat(added).isEqualTo(5);
        assertThat(rows("vocab_item")).isEqualTo(500);
    }
}
