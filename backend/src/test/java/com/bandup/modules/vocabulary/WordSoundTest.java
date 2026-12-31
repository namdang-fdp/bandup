package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.ai.AiServer.Call;
import com.bandup.infrastructure.ai.AiServer.Reply;
import com.bandup.modules.vocabulary.job.WordSoundJob;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

/** Words of published decks get one file each, once, and nothing else is ever sent. */
class WordSoundTest extends DeckApiTestBase {
    private static final String VOICES = "/internal/v1/word-voices";
    private static final String SOUNDS = "/internal/v1/word-sounds";
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    @Autowired WordSoundJob job;

    private String voice;

    /** What ai-service says instead of making a file, or null. */
    private volatile Reply refusal;

    private volatile int slowness;

    @BeforeEach
    void aiService() {
        jdbc.update("DELETE FROM vocabulary.word_sound");
        voice = "Amy";
        refusal = null;
        slowness = 0;
        AI.reset();
        AI.answer = this::answer;
    }

    @AfterEach
    void forget() {
        AI.reset();
    }

    private Reply answer(Call call) {
        if (call.path().equals("/internal/v1/costs"))
            return new Reply(200, "{\"success\":true,\"data\":[]}");
        if (call.path().equals(VOICES))
            return new Reply(
                    200,
                    JSON.writeValueAsString(
                            Map.of(
                                    "success",
                                    true,
                                    "data",
                                    voice == null ? List.of() : List.of(voice))));
        if (!call.path().equals(SOUNDS)) return AiServer.error(404, "NOT_FOUND");
        if (refusal != null) return refusal;
        try {
            Thread.sleep(slowness);
            // As the real one does: the file goes where the backend says.
            var file = call.body().at("/input/text").asString() + " by " + voice;
            var put =
                    HttpRequest.newBuilder(
                                    URI.create(call.body().at("/input/uploadUrl").asString()))
                            .header("Content-Type", "audio/mpeg")
                            .PUT(HttpRequest.BodyPublishers.ofString(file))
                            .build();
            assertThat(HTTP.send(put, HttpResponse.BodyHandlers.discarding()).statusCode())
                    .isEqualTo(200);
            return AiServer.ok(Map.of("sizeBytes", file.length()));
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private List<Call> asked() {
        return AI.calls.stream().filter(call -> call.path().equals(SOUNDS)).toList();
    }

    private List<String> sent() {
        return asked().stream().map(call -> call.body().at("/input/text").asString()).toList();
    }

    private static ObjectNode said(String term, String ipa) {
        return card(term, "nghĩa của " + term).put("ipa", ipa);
    }

    private static ObjectNode deckOf(String title, ObjectNode... cards) {
        var deck = deck(title);
        var items = (ArrayNode) deck.path("items");
        for (var card : cards) items.add(card);
        return deck;
    }

    private JsonNode published(ObjectNode deck) {
        var created = created("reviewer", deck);
        share("reviewer", id(created));
        return created;
    }

    private JsonNode card(JsonNode deck, String user, String term) {
        return opened(user, id(deck))
                .path("items")
                .valueStream()
                .filter(item -> item.path("term").asString().equals(term))
                .findFirst()
                .orElseThrow();
    }

    private static String sound(JsonNode card) {
        var sound = card.path("sound");
        return sound.isNull() ? null : sound.asString();
    }

    private List<Map<String, Object>> rows() {
        return jdbc.queryForList(
                "SELECT term, status, tries FROM vocabulary.word_sound ORDER BY term, said");
    }

    private static Map<String, Object> row(String term, String status, int tries) {
        return Map.of("term", term, "status", status, "tries", tries);
    }

    private HttpResponse<String> fetch(String path, String... headers) {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port() + path));
        if (headers.length > 0) request.headers(headers);
        try {
            return HTTP.send(
                    request.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private int port() {
        return api.port();
    }

    @Test
    void onlyWordsOfPublishedDecksAreSent() {
        created("learner", deck("Riêng", "secret", "bí mật"));
        var waiting = created("learner", deck("Chờ duyệt", "waiting", "đang chờ"));
        assertThat(submit("learner", id(waiting)).status()).isEqualTo(200);
        var gone = published(deck("Đã gỡ", "gone", "đã gỡ"));
        assertThat(decide("boss", id(gone), "archive", null, "Sai").status()).isEqualTo(200);
        var shared =
                published(
                        deck(
                                "Chung",
                                "commute",
                                "đi làm",
                                "Bus  stop",
                                "trạm xe",
                                "24/7",
                                "cả ngày",
                                "look (at)",
                                "nhìn"));
        // Not what everybody sees until it is published again.
        var later = JSON.createObjectNode();
        later.putArray("items").add(card("later", "sau này"));
        assertThat(call("POST", "reviewer", DECKS + "/" + id(shared) + "/items", later).status())
                .isEqualTo(201);

        job.run();

        assertThat(sent()).containsExactlyInAnyOrder("commute", "Bus stop");
        var order = asked().getFirst().body();
        // Nobody is named, neither who made the deck nor who learns it.
        assertThat(order.path("userId").asString()).isEqualTo(new UUID(0, 0).toString());
        assertThat(rows()).containsExactly(row("bus stop", "READY", 1), row("commute", "READY", 1));
        job.run();
        assertThat(asked()).hasSize(2);
    }

    @Test
    void aWordSaidByMeaningHasAFileForEachWay() {
        var shared =
                published(
                        deckOf(
                                "Hai cách đọc",
                                said("record", "/ˈrekɔːd/"),
                                card("to record", "ghi âm"),
                                card("lead", "chì")));
        var verbs = published(deckOf("Động từ", said("record", "/rɪˈkɔːd/, /ˈrekɔːd/")));

        job.run();

        assertThat(asked())
                .extracting(call -> call.body().at("/input/ipa").asString(""))
                .containsExactlyInAnyOrder("ˈɹɛkɔːd", "ɹɪˈkɔːd", "");
        var noun = sound(card(shared, "reviewer", "record"));
        var verb = sound(card(verbs, "reviewer", "record"));
        assertThat(noun).startsWith("/api/v1/word-sounds/").endsWith(".mp3").isNotEqualTo(verb);
        assertThat(verb).isNotNull();
        assertThat(noun).doesNotContain("record");
        // No way of saying it, no file.
        assertThat(sound(card(shared, "reviewer", "lead"))).isNull();

        // A card of one's own has the file of the same word, and is not sent anywhere.
        var mine =
                created(
                        "learner",
                        deckOf(
                                "Của tôi",
                                said(" Record", "ˈrekɔːd"),
                                card("RECORD", "?"),
                                card("To  Record", "ghi âm"),
                                card("mine", "của tôi")));
        assertThat(sound(card(mine, "learner", "Record"))).isEqualTo(noun);
        assertThat(sound(card(mine, "learner", "RECORD"))).isNull();
        assertThat(sound(card(mine, "learner", "To  Record"))).isNotNull();
        assertThat(sound(card(mine, "learner", "mine"))).isNull();
        job.run();
        assertThat(asked()).hasSize(3);
        // The words due today carry it too.
        var due = call("GET", "learner", "/reviews/due?direction=EN_VI", null).data();
        assertThat(due.valueStream().map(word -> sound(word.path("card"))).toList()).contains(noun);
    }

    @Test
    void theFileIsServedToAnyoneAndKept() {
        var shared = published(deck("Chung", "commute", "đi làm"));
        job.run();
        var path = sound(card(shared, "reviewer", "commute"));

        var whole = fetch(path);
        assertThat(whole.statusCode()).isEqualTo(200);
        assertThat(whole.body()).isEqualTo("commute by Amy");
        assertThat(whole.headers().firstValue("Content-Type")).hasValue("audio/mpeg");
        assertThat(whole.headers().firstValue("Cache-Control"))
                .hasValue("max-age=31536000, public, immutable");
        assertThat(whole.headers().allValues("Set-Cookie")).isEmpty();
        var part = fetch(path, "Range", "bytes=0-6");
        assertThat(part.statusCode()).isEqualTo(206);
        assertThat(part.body()).isEqualTo("commute");
        assertThat(fetch("/api/v1/word-sounds/" + UUID.randomUUID() + ".mp3").statusCode())
                .isEqualTo(404);
    }

    @Test
    void twoRunsAtOncePayOnce() {
        var cards = new String[24];
        for (int i = 0; i < cards.length; i += 2) {
            cards[i] = "word " + (char) ('a' + i / 2);
            cards[i + 1] = "nghĩa " + i;
        }
        published(deck("Nhiều", cards));
        slowness = 50;

        CompletableFuture.allOf(
                        CompletableFuture.runAsync(job::run), CompletableFuture.runAsync(job::run))
                .join();

        assertThat(sent()).hasSize(12).doesNotHaveDuplicates();
        assertThat(rows())
                .hasSize(12)
                .allSatisfy(row -> assertThat(row).containsEntry("status", "READY"));
    }

    @Test
    void theMonthLimitStopsIt() {
        published(deck("Chung", "commute", "đi làm", "landfill", "bãi rác"));
        usage("speaking-better-voice", "9.0");
        String spent = AI.usage;
        usage("word-sound", "1.60");

        job.run();
        assertThat(asked()).isEmpty();

        // Room for one more word; what that costs is counted at once.
        usage("word-sound", "1.5999");
        job.run();
        assertThat(asked()).hasSize(1);

        // Money spent on other things is not this limit.
        AI.usage = spent;
        job.run();
        assertThat(asked()).hasSize(2);
    }

    private void usage(String feature, String cost) {
        AI.usage =
                """
                [{"day":"2026-12-01","feature":"%s","provider":"aws","model":"polly-neural",\
                "unit":"CHARACTER","calls":1,"failed":0,"cost":%s,"inputQuantity":1,\
                "outputQuantity":0}]\
                """
                        .formatted(feature, cost);
    }

    @Test
    void theSharedLimitStopsIt() {
        published(deck("Chung", "commute", "đi làm"));
        var before =
                jdbc.queryForList(
                        "SELECT amount FROM control.setting WHERE code = 'AI_CAP_USD'",
                        BigDecimal.class);
        assertThat(before).hasSize(1);
        limit("AI_CAP_USD", 0);
        try {
            job.run();
            assertThat(asked()).isEmpty();
            assertThat(rows()).isEmpty();
        } finally {
            jdbc.update(
                    "UPDATE control.setting SET amount = ? WHERE code = 'AI_CAP_USD'",
                    before.getFirst());
        }
    }

    @Test
    void whatSaysNothingAboutTheWordCostsNoTry() {
        published(deck("Chung", "commute", "đi làm"));
        // Off.
        voice = null;
        job.run();
        // An ai-service from before.
        AI.answer = call -> AiServer.error(404, "NOT_FOUND");
        job.run();
        assertThat(asked()).isEmpty();
        assertThat(rows()).isEmpty();

        AI.answer = this::answer;
        voice = "Amy";
        for (String code : List.of("NOT_FOUND", "LEDGER_UNAVAILABLE", "OPERATION_IN_PROGRESS")) {
            refusal = AiServer.error(code.equals("NOT_FOUND") ? 404 : 503, code);
            for (int i = 0; i < 2; i++) job.run();
        }
        assertThat(rows()).containsExactly(row("commute", "PENDING", 0));
        refusal = null;
        job.run();
        assertThat(rows()).containsExactly(row("commute", "READY", 1));
        // Each time the same order, so the ledger pays it once.
        assertThat(asked()).extracting(call -> call.body().path("requestId")).hasSize(7);
        assertThat(asked().stream().map(call -> call.body().path("requestId")).distinct())
                .hasSize(1);
    }

    @Test
    void aRefusedWordIsGivenUpAfterThreeTries() {
        published(deck("Chung", "commute", "đi làm", "landfill", "bãi rác"));
        refusal = AiServer.error(422, "AI_FAILED");

        for (int i = 0; i < 4; i++) job.run();

        // Both are asked in the same run, as this is about the word alone.
        assertThat(sent())
                .containsExactly(
                        "commute", "landfill", "commute", "landfill", "commute", "landfill");
        assertThat(asked().stream().map(call -> call.body().path("requestId")).distinct())
                .hasSize(6);
        assertThat(rows())
                .containsExactly(row("commute", "FAILED", 3), row("landfill", "FAILED", 3));
    }

    @Test
    void noAnswerEndsTheRunAndTheOtherWordsComeFirstNextTime() {
        published(deck("Chung", "commute", "đi làm", "landfill", "bãi rác"));
        refusal = AiServer.error(503, "AI_UNAVAILABLE");

        job.run();
        job.run();
        job.run();

        assertThat(sent()).containsExactly("commute", "landfill", "commute");
        // The same request, so what was paid before is not paid again.
        assertThat(asked().get(2).body().path("requestId"))
                .isEqualTo(asked().get(0).body().path("requestId"));
        refusal = null;
        job.run();
        assertThat(rows()).containsExactly(row("commute", "READY", 3), row("landfill", "READY", 2));
    }

    @Test
    void anotherVoiceReplacesAFileOnceTheNewOneIsThere() {
        var shared = published(deck("Chung", "commute", "đi làm"));
        job.run();
        var old = sound(card(shared, "reviewer", "commute"));

        voice = "Emma";
        refusal = AiServer.error(503, "AI_UNAVAILABLE");
        job.run();
        assertThat(sound(card(shared, "reviewer", "commute"))).isEqualTo(old);
        assertThat(fetch(old).statusCode()).isEqualTo(200);

        refusal = null;
        job.run();
        var replaced = sound(card(shared, "reviewer", "commute"));
        assertThat(replaced).isNotEqualTo(old);
        assertThat(fetch(replaced).body()).isEqualTo("commute by Emma");
        assertThat(fetch(old).statusCode()).isEqualTo(404);
    }
}
