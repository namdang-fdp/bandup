package com.bandup.modules.practice.listening;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient;
import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;
import com.bandup.modules.practice.listening.service.ClipService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

/** Published tests whose sentences learners practise. */
abstract class ListeningTestBase extends PracticeApiTestBase {
    static final String CLIPS = "/listening/clips";

    /** Cut into the two sentences of the samples shared with ai-service. */
    static final String TRANSCRIPT =
            "**Question 1.** Bob can't go to the coast.\n\nWell-known, Ms Oanh!";

    private static final HttpClient HTTP = HttpClient.newHttpClient();

    @Autowired ClipService clips;

    @Value("${local.server.port}")
    int serverPort;

    @BeforeEach
    void quiet() {
        AI.reset();
    }

    /** Jobs still waiting for another try find nothing to do. */
    @AfterEach
    void forgetClips() {
        for (String table : List.of("sentence_practice", "sentence_try", "clip_sentence", "clip"))
            jdbc.update("DELETE FROM practice." + table);
    }

    static JsonNode contract(String name) throws IOException {
        return JSON.readTree(
                Files.readString(Path.of("../ai-service/tests/contract/" + name + ".json")));
    }

    ObjectNode listening(String transcript) throws IOException {
        var request = withMedia(vstep(TestKind.PART, Skill.LISTENING));
        ((ObjectNode) request.at("/sections/0/content")).put("transcript", transcript);
        return request;
    }

    /** Publishes a test with one clip and returns the id of the clip. */
    String clip(String transcript) throws IOException {
        String test = published(listening(transcript));
        clips.compareWithContent();
        return clipOf(test);
    }

    String clipOf(String test) {
        return jdbc.queryForObject(
                "SELECT id::text FROM practice.clip WHERE source_id = ?::uuid", String.class, test);
    }

    String testOf(String clip) {
        return jdbc.queryForObject(
                "SELECT source_id::text FROM practice.clip WHERE id = ?::uuid", String.class, clip);
    }

    UUID preparation(String clip) {
        return jdbc.queryForObject(
                "SELECT preparation_id FROM practice.clip WHERE id = ?::uuid", UUID.class, clip);
    }

    /** As if the author had replaced it: content then has a new version. */
    void rewrite(String test, String transcript) {
        jdbc.update(
                "UPDATE content.section SET content = jsonb_set(content, '{transcript}', to_jsonb(?::text)) WHERE test_id = ?::uuid",
                transcript,
                test);
        jdbc.update(
                "UPDATE content.test SET published_at = clock_timestamp() WHERE id = ?::uuid",
                test);
    }

    void status(String test, String status) {
        jdbc.update("UPDATE content.test SET status = ? WHERE id = ?::uuid", status, test);
    }

    Reply get(String user, String path) {
        return api.send("GET", CLIPS + path, user, null);
    }

    JsonNode detail(String user, String clip) {
        var reply = get(user, "/" + clip);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    Reply open(String user, String clip, int index) {
        return api.send("POST", sentence(clip, index) + "/open", user, null);
    }

    static String sentence(String clip, int index) {
        return CLIPS + "/" + clip + "/sentences/" + index;
    }

    Reply write(
            String user,
            String clip,
            int index,
            String difficulty,
            List<String> words,
            List<Integer> revealed) {
        var body = JSON.createObjectNode().put("difficulty", difficulty);
        body.set("words", JSON.valueToTree(words));
        body.set("revealed", JSON.valueToTree(revealed));
        return api.send("POST", sentence(clip, index) + "/dictation", user, body.toString());
    }

    Reply speak(String user, String clip, int index, byte[] recording) {
        var request =
                HttpRequest.newBuilder(
                                URI.create(
                                        "http://localhost:"
                                                + serverPort
                                                + "/api/v1"
                                                + sentence(clip, index)
                                                + "/shadowing"))
                        .POST(HttpRequest.BodyPublishers.ofByteArray(recording))
                        .header("Origin", ApiClient.ORIGIN)
                        .header("Content-Type", "audio/wav")
                        .header(
                                "Cookie",
                                (user == null ? "" : "bandup.session_token=" + user + "; ")
                                        + "XSRF-TOKEN=fixture")
                        .header("X-XSRF-TOKEN", "fixture")
                        .build();
        try {
            var response = HTTP.send(request, HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), JSON.readTree(response.body()));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
