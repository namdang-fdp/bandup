package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.storage.StorageStack;

import org.junit.jupiter.api.Test;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

import okhttp3.Request;

class VoiceTest extends SpeakingTestBase {
    private static final String VOICES = "/speaking/voices";
    // One for each test: a sample stays, like the voices themselves.
    private static final String SONIA = VOICES + "/en-GB-SoniaNeural/sample";
    private static final String GUY = VOICES + "/en-US-GuyNeural/sample";

    /** Writes a file, as ai-service does. */
    private static AiServer.Reply azure(AiServer.Call call) {
        if (!call.path().endsWith("/voice-samples")) return AiServer.error(503, "AI_UNAVAILABLE");
        try {
            var url = URI.create(call.body().at("/input/uploadUrl").asString());
            var sound = "hello from " + call.body().at("/input/voice").asString();
            HTTP.send(
                    HttpRequest.newBuilder(url)
                            .PUT(HttpRequest.BodyPublishers.ofString(sound))
                            .build(),
                    HttpResponse.BodyHandlers.discarding());
        } catch (Exception e) {
            return AiServer.error(503, "STORAGE");
        }
        return AiServer.ok(Map.of("sizeBytes", 5));
    }

    private static long orders() {
        return AI.calls.stream().filter(call -> call.path().endsWith("/voice-samples")).count();
    }

    @Test
    void withoutAzureAFewVoicesAreStillThere() {
        var voices = api.send("GET", VOICES, "learner", null).data();
        assertThat(voices.size()).isGreaterThan(3);
        assertThat(voices.get(0).path("locale").asString()).isEqualTo("en-US");
        assertThat(api.send("GET", VOICES, null, null).status()).isEqualTo(401);
    }

    @Test
    void aSampleIsMadeOnceForEverybody() throws Exception {
        AI.answer = VoiceTest::azure;
        var first = api.send("GET", GUY, "learner", null);
        assertThat(first.status()).as(first.body().toString()).isEqualTo(200);
        String url = first.data().path("url").asString();
        try (var reply =
                StorageStack.http().newCall(new Request.Builder().url(url).build()).execute()) {
            assertThat(reply.body().string()).isEqualTo("hello from en-US-GuyNeural");
        }
        assertThat(api.send("GET", GUY, "somebody", null).status()).isEqualTo(200);
        assertThat(orders()).isEqualTo(1);
    }

    @Test
    void aSampleThatFailsCanBeAskedForAgain() {
        assertThat(api.send("GET", SONIA, "learner", null).error())
                .isEqualTo("SPEAKING_UNAVAILABLE");
        AI.answer = VoiceTest::azure;
        assertThat(api.send("GET", SONIA, "learner", null).status()).isEqualTo(200);
        assertThat(api.send("GET", VOICES + "/vi-VN-HoaiMyNeural/sample", "learner", null).status())
                .isEqualTo(404);
        assertThat(orders()).isEqualTo(2);
    }

    @Test
    void theLearnerChoosesTheVoiceAndTheRoom() {
        String test = published(vstepSpeaking());
        var request =
                JSON.createObjectNode()
                        .put("testId", test)
                        .put("mode", "PRACTICE")
                        .put("voice", "en-GB-RyanNeural")
                        .put("room", "CAFE");
        var session = api.send("POST", SESSIONS, "learner", request.toString()).data();
        assertThat(session.path("voice").asString()).isEqualTo("en-GB-RyanNeural");
        assertThat(session.path("room").asString()).isEqualTo("CAFE");
        assertThat(entered(id(session)).path("voice").asString()).isEqualTo("en-GB-RyanNeural");
        end(id(session), "LEFT");

        request.put("voice", "en-US-Nobody");
        assertThat(api.send("POST", SESSIONS, "learner", request.toString()).status())
                .isEqualTo(400);
        request.remove("voice");
        request.put("room", "MOON");
        assertThat(api.send("POST", SESSIONS, "learner", request.toString()).status())
                .isEqualTo(400);
        request.remove("room");
        var plain = api.send("POST", SESSIONS, "learner", request.toString()).data();
        assertThat(plain.path("room").asString()).isEqualTo("EXAM");
        assertThat(plain.path("voice").asString()).isEqualTo("en-US-JennyNeural");
    }
}
