package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.practice.speaking.job.RecordingRetentionJob;
import com.bandup.modules.practice.speaking.job.SpeakingUpkeepJob;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import okhttp3.Request;

/** Feedback on single answers, questions that are said again, and the better version read aloud. */
class SpeakingAnswerTest extends SpeakingTestBase {
    private static final String GRADINGS = "/internal/v1/speaking-gradings";
    private static final String TRIES = "/internal/v1/speaking-tries";
    private static final String READINGS = "/internal/v1/readings";

    @Autowired SpeakingUpkeepJob upkeep;
    @Autowired RecordingRetentionJob retention;

    private static Map<String, Object> card(int turn, String quote) {
        return Map.of(
                "turn",
                turn,
                "reasons",
                quote == null
                        ? List.of()
                        : List.of(Map.of("quote", quote, "comment", "Đúng ý " + turn)),
                "next",
                List.of("Thêm ví dụ."),
                "corrections",
                List.of(),
                "better",
                quote == null ? "" : quote + " really");
    }

    private static Map<String, Object> graded(Integer weakest, List<Object> cards) {
        var grade = new HashMap<>(vstepGrade());
        grade.put("weakest", weakest);
        grade.put("answers", cards);
        return grade;
    }

    private static Map<String, Object> heard(String text) {
        var result = new HashMap<String, Object>();
        result.put("promptVersion", 1);
        result.put("seconds", 6.4);
        result.put("phrases", JSON.convertValue(answer(1, text).path("phrases"), List.class));
        result.put(
                "comparison",
                text.isEmpty() ? null : Map.of("improved", "Rõ hơn.", "missing", "Thêm lý do."));
        return result;
    }

    private static AiServer.Reply all(AiServer.Call call) {
        return switch (call.path()) {
            case TRIES -> AiServer.ok(heard("I think so because it helps"));
            case READINGS -> read(call);
            default -> AiServer.ok(graded(2, List.of(card(2, "I think"), card(3, null))));
        };
    }

    /** Writes the file, as ai-service does. */
    private static AiServer.Reply read(AiServer.Call call) {
        try {
            HTTP.send(
                    HttpRequest.newBuilder(
                                    URI.create(call.body().at("/input/uploadUrl").asString()))
                            .header("Content-Type", "audio/mpeg")
                            .PUT(HttpRequest.BodyPublishers.ofString("a voice"))
                            .build(),
                    HttpResponse.BodyHandlers.discarding());
        } catch (IOException | InterruptedException e) {
            return AiServer.error(503, "STORAGE");
        }
        return AiServer.ok(Map.of("sizeBytes", 7));
    }

    private static List<AiServer.Call> calls(String path) {
        return AI.calls.stream().filter(call -> call.path().equals(path)).toList();
    }

    /** Turn 2 has words, 3 is silence, and 4 could not be understood. */
    private String session() {
        String id = id(begun());
        entered(id);
        said(id, 2, "I think so");
        said(id, 3, "");
        said(id, 4, null);
        end(id, "COMPLETED");
        return id;
    }

    private String gradedSession() {
        AI.answer = SpeakingAnswerTest::all;
        String id = session();
        awaitGrading(id, "/grading/status", "SUCCEEDED");
        return id;
    }

    private void awaitGrading(String session, String field, String status) {
        await().atMost(Duration.ofSeconds(30))
                .until(() -> read(session).at(field).asString("").equals(status));
    }

    // Feedback

    @Test
    void everyAnswerThatWasUnderstoodGetsFeedback() {
        String id = gradedSession();
        var session = read(id);
        assertThat(session.at("/grading/answers").asString()).isEqualTo("SUCCEEDED");
        assertThat(session.at("/grading/weakestTurn").asInt()).isEqualTo(2);
        var answers = session.path("answers");
        assertThat(answers.at("/0/feedback/reasons/0/quote").asString()).isEqualTo("I think");
        assertThat(answers.at("/0/feedback/better").asString()).isEqualTo("I think really");
        assertThat(answers.at("/0/measures/words").asInt()).isEqualTo(3);
        assertThat(answers.at("/0/answerSeconds").asInt()).isEqualTo(40);
        assertThat(answers.at("/1/feedback/reasons")).isEmpty();
        assertThat(answers.at("/1/feedback/better").isNull()).isTrue();
        // Nobody guesses about what could not be understood.
        assertThat(answers.at("/2/feedback").isNull()).isTrue();
        assertThat(answers.at("/2/measures").isNull()).isTrue();

        var input = calls(GRADINGS).getFirst().body().path("input");
        assertThat(input.path("answers")).hasSize(2);
        assertThat(input.at("/answers/0/turn").asInt()).isEqualTo(2);
        assertThat(input.path("graded").isNull()).isTrue();
    }

    @Test
    void aSessionThatWasGradedBeforeStaysAsItWas() {
        AI.answer = call -> AiServer.ok(vstepGrade());
        String id = session();
        awaitGrading(id, "/grading/status", "SUCCEEDED");
        var session = read(id);
        assertThat(session.at("/grading/answers").isNull()).isTrue();
        assertThat(session.at("/answers/0/feedback").isNull()).isTrue();
        AI.calls.clear();
        assertThat(of("learner", "POST", id, "/grading").status()).isEqualTo(200);
        assertThat(rows("ai_grading")).isEqualTo(1);
        assertThat(read(id).at("/grading/answers").isNull()).isTrue();
    }

    @Test
    void missingFeedbackIsAskedForAgainForFreeAndTheScoreStays() {
        AI.answer = call -> AiServer.ok(graded(null, List.of()));
        String id = session();
        awaitGrading(id, "/grading/status", "SUCCEEDED");
        var before = read(id).path("grading");
        assertThat(before.path("answers").asString()).isEqualTo("FAILED");
        AI.calls.clear();
        // Another score, a stranger's turn and half a card are not taken.
        AI.answer =
                call -> {
                    var other =
                            new HashMap<>(
                                    grade(
                                            "GRAMMAR",
                                            "9",
                                            "VOCABULARY",
                                            "9",
                                            "FLUENCY",
                                            "9",
                                            "CONTENT",
                                            "9"));
                    other.put(
                            "answers",
                            List.of(card(2, "I think"), card(9, "x"), Map.of("turn", 3)));
                    return AiServer.ok(other);
                };
        noSpeechLeft();
        assertThat(of("learner", "POST", id, "/grading").data().at("/grading/answers").asString())
                .isEqualTo("QUEUED");
        // Twice is once.
        of("learner", "POST", id, "/grading");
        awaitGrading(id, "/grading/answers", "FAILED");
        var after = read(id);
        assertThat(after.at("/grading/score")).isEqualTo(before.path("score"));
        assertThat(after.at("/answers/0/feedback/better").asString()).isEqualTo("I think really");
        assertThat(after.at("/answers/1/feedback").isNull()).isTrue();
        assertThat(calls(GRADINGS)).hasSize(1);
        var input = calls(GRADINGS).getFirst().body().path("input");
        assertThat(input.at("/graded/criteria")).hasSize(4);
        assertThat(input.at("/graded/pronunciation").asString()).isEqualTo("Tập âm cuối.");
        assertThat(use(id)).isEqualTo("COMMITTED 1");

        AI.answer = call -> AiServer.ok(graded(null, List.of(card(3, null))));
        of("learner", "POST", id, "/grading");
        awaitGrading(id, "/grading/answers", "SUCCEEDED");
        // Only the one that was still missing.
        assertThat(calls(GRADINGS).getLast().body().at("/input/answers")).hasSize(1);
        assertThat(rows("ai_grading")).isEqualTo(1);
    }

    @Test
    void askingAgainEndsWhenNoAnswerEverComes() {
        AI.answer = call -> AiServer.ok(graded(null, List.of()));
        String id = session();
        awaitGrading(id, "/grading/status", "SUCCEEDED");
        AI.answer = call -> AiServer.error(503, "AI_UNAVAILABLE");
        of("learner", "POST", id, "/grading");
        upkeep.run();
        assertThat(read(id).at("/grading/answers").asString()).isEqualTo("QUEUED");
        jdbc.update(
                "UPDATE practice.ai_grading SET answers_requested_at = now() - interval '3 hours'");
        upkeep.run();
        assertThat(read(id).at("/grading/answers").asString()).isEqualTo("FAILED");
        assertThat(read(id).at("/grading/status").asString()).isEqualTo("SUCCEEDED");
    }

    // Said again

    private Reply form(String user, String session, int turn) {
        return of(user, "POST", session, "/answers/" + turn + "/tries/upload");
    }

    private String uploaded(String session, int turn) {
        var reply = form("learner", session, turn);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        var form = reply.data();
        Map<String, String> fields = new HashMap<>();
        form.path("fields")
                .properties()
                .forEach(field -> fields.put(field.getKey(), field.getValue().asString()));
        var upload =
                new ObjectStorage.Upload(
                        form.path("key").asString(),
                        form.path("url").asString(),
                        fields,
                        Instant.parse(form.path("expiresAt").asString()));
        try {
            assertThat(ObjectStorageTest.post(upload, "wav".getBytes()).status()).isEqualTo(204);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        return upload.key();
    }

    private Reply send(String user, String session, int turn, String upload) {
        return api.send(
                "POST",
                SESSIONS + "/" + session + "/answers/" + turn + "/tries",
                user,
                JSON.createObjectNode().put("uploadKey", upload).toString());
    }

    private JsonNode tries(String session) {
        return of("learner", "GET", session, "/tries").data();
    }

    private JsonNode awaitTry(String session, int index, String status) {
        await().atMost(Duration.ofSeconds(30))
                .until(() ->
                        tries(session)
                                .at("/tries/" + index + "/status")
                                .asString("")
                                .equals(status));
        return tries(session).at("/tries/" + index);
    }

    private static String fetched(String url) throws IOException {
        try (var reply =
                StorageStack.http().newCall(new Request.Builder().url(url).build()).execute()) {
            return reply.code() + " " + reply.body().string();
        }
    }

    @Test
    void aQuestionIsSaidAgainThreeTimesForFree() throws Exception {
        String id = gradedSession();
        var before = read(id).path("grading");
        String upload = uploaded(id, 2);
        assertThat(send("learner", id, 2, upload).status()).isEqualTo(201);
        var first = awaitTry(id, 0, "SUCCEEDED");
        assertThat(first.path("turn").asInt()).isEqualTo(2);
        assertThat(first.path("improved").asString()).isEqualTo("Rõ hơn.");
        assertThat(first.path("missing").asString()).isEqualTo("Thêm lý do.");
        assertThat(first.at("/measures/words").asInt()).isEqualTo(6);
        assertThat(fetched(first.path("recordingUrl").asString())).isEqualTo("200 wav");

        var input = calls(TRIES).getFirst().body().path("input");
        assertThat(input.path("first").asString()).isEqualTo("I think so");
        assertThat(input.at("/advice/0").asString()).isEqualTo("Thêm ví dụ.");
        assertThat(input.path("accounts").toString()).isEqualTo("[\"FREE\",\"PAID\"]");

        // A click that comes late finds the try there is.
        assertThat(id(send("learner", id, 2, upload).data())).isEqualTo(id(first));
        for (int i = 1; i < 3; i++) {
            send("learner", id, 2, uploaded(id, 2));
            awaitTry(id, i, "SUCCEEDED");
        }
        assertThat(form("learner", id, 2).error()).isEqualTo("NO_TRIES_LEFT");
        // The others have their own three, silence and what nobody understood too.
        assertThat(form("learner", id, 3).status()).isEqualTo(200);
        assertThat(form("learner", id, 4).status()).isEqualTo(200);
        assertThat(rows("speaking_try")).isEqualTo(3);
        assertThat(read(id).path("grading")).isEqualTo(before);
        assertThat(use(id)).isEqualTo("COMMITTED 1");
    }

    @Test
    void twoTabsAtOnceMakeOneTry() throws Exception {
        String id = gradedSession();
        var hold = new CountDownLatch(1);
        AI.answer =
                call -> {
                    try {
                        hold.await(20, TimeUnit.SECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    return all(call);
                };
        var uploads = List.of(uploaded(id, 2), uploaded(id, 2), uploaded(id, 2));
        var sent = new CopyOnWriteArrayList<Reply>();
        try (var threads = Executors.newFixedThreadPool(3)) {
            threads.invokeAll(
                    uploads.stream()
                            .map(upload ->
                                    (Callable<Boolean>)
                                            () -> sent.add(send("learner", id, 2, upload)))
                            .toList());
        }
        assertThat(sent).allMatch(reply -> reply.status() == 201);
        assertThat(sent.stream().map(reply -> id(reply.data())).distinct()).hasSize(1);
        assertThat(rows("speaking_try")).isEqualTo(1);
        hold.countDown();
        awaitTry(id, 0, "SUCCEEDED");
        assertThat(calls(TRIES)).hasSize(1);
    }

    @Test
    void whatFailsBecauseOfUsDoesNotCount() throws Exception {
        String id = gradedSession();
        AI.answer = call -> AiServer.error(422, "AI_FAILED");
        for (int i = 0; i < 3; i++) {
            send("learner", id, 2, uploaded(id, 2));
            awaitTry(id, i, "FAILED");
        }
        assertThat(form("learner", id, 2).status()).isEqualTo(200);
        String url = tries(id).at("/tries/0/recordingUrl").asString();
        assertThat(fetched(url)).startsWith("200");
        retention.run();
        assertThat(tries(id).at("/tries/0/recordingUrl").isNull()).isTrue();
        assertThat(fetched(url)).startsWith("404");

        // The service never answers.
        AI.answer = call -> AiServer.error(503, "AI_UNAVAILABLE");
        send("learner", id, 2, uploaded(id, 2));
        jdbc.update("UPDATE practice.speaking_try SET created_at = now() - interval '21 minutes'");
        upkeep.run();
        assertThat(awaitTry(id, 3, "FAILED").path("phrases").isNull()).isTrue();
    }

    @Test
    void silenceIsATryWithoutAComparison() {
        String id = gradedSession();
        AI.answer = call -> AiServer.ok(heard(""));
        send("learner", id, 3, uploaded(id, 3));
        var silent = awaitTry(id, 0, "SUCCEEDED");
        assertThat(silent.path("phrases")).isEmpty();
        assertThat(silent.path("phrases").isNull()).isFalse();
        assertThat(silent.path("improved").isNull()).isTrue();
    }

    @Test
    void othersCanDoNothingHere() {
        String id = gradedSession();
        String upload = uploaded(id, 2);
        assertThat(of("guest", "GET", id, "/tries").status()).isEqualTo(404);
        assertThat(form("guest", id, 2).status()).isEqualTo(404);
        assertThat(send("guest", id, 2, upload).status()).isEqualTo(404);
        assertThat(of("guest", "POST", id, "/answers/2/voice").status()).isEqualTo(404);
        assertThat(form("learner", id, 99).status()).isEqualTo(404);
        // An upload of somebody else, or nothing at all.
        String other = upload.replace(userId("learner"), userId("guest"));
        assertThat(send("learner", id, 2, other).status()).isEqualTo(403);
        assertThat(send("learner", id, 2, "x").status()).isEqualTo(403);
        assertThat(
                        send(
                                        "learner",
                                        id,
                                        2,
                                        upload.substring(0, upload.lastIndexOf('/') + 1)
                                                + UUID.randomUUID())
                                .status())
                .isEqualTo(404);
        for (String path : List.of("/tries", "/answers/2/tries/upload"))
            assertThat(of(null, path.equals("/tries") ? "GET" : "POST", id, path).status())
                    .isIn(401, 403);
        assertThat(rows("speaking_try")).isZero();
    }

    @Test
    void nobodyRecordsWhatCannotBeHeard() {
        AI.answer = call -> AiServer.error(422, "AI_FAILED");
        String failed = session();
        awaitGrading(failed, "/grading/status", "FAILED");
        assertThat(form("learner", failed, 2).error()).isEqualTo("NOT_GRADED");

        String id = gradedSession();
        String upload = uploaded(id, 2);
        assertThat(tries(id).path("available").asBoolean()).isTrue();
        assertThat(tries(id).path("maxTries").asInt()).isEqualTo(3);
        noSpeechLeft();
        assertThat(tries(id).path("available").asBoolean()).isFalse();
        assertThat(form("learner", id, 2).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        assertThat(send("learner", id, 2, upload).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        limit("SPEECH_HOURS", 2);
        assertThat(tries(id).path("available").asBoolean()).isTrue();
        level("SPEAKING_ROOM", "OFF");
        assertThat(tries(id).path("available").asBoolean()).isFalse();
        assertThat(form("learner", id, 2).error()).isEqualTo("SPEAKING_UNAVAILABLE");
    }

    @Test
    void recordingsOfTriesGoWithTheOthers() throws Exception {
        String id = gradedSession();
        send("learner", id, 2, uploaded(id, 2));
        String first = awaitTry(id, 0, "SUCCEEDED").path("recordingUrl").asString();
        assertThat(of("learner", "DELETE", id, "/recordings").status()).isEqualTo(204);
        assertThat(tries(id).at("/tries/0/recordingUrl").isNull()).isTrue();
        assertThat(tries(id).at("/tries/0/phrases")).hasSize(1);
        assertThat(fetched(first)).startsWith("404");

        send("learner", id, 2, uploaded(id, 2));
        String second = awaitTry(id, 1, "SUCCEEDED").path("recordingUrl").asString();
        retention.run();
        assertThat(fetched(second)).startsWith("200");
        jdbc.update(
                "UPDATE practice.speaking_try SET recording_expires_at = recording_expires_at - interval '30 days' WHERE recording_key IS NOT NULL");
        retention.run();
        assertThat(tries(id).at("/tries/1/recordingUrl").isNull()).isTrue();
        assertThat(fetched(second)).startsWith("404");
    }

    // Read aloud

    private Reply voice(String session, int turn) {
        return of("learner", "POST", session, "/answers/" + turn + "/voice");
    }

    @Test
    void theBetterVersionIsReadOnceAndKept() throws Exception {
        String id = gradedSession();
        assertThat(read(id).at("/grading/readAloud").asBoolean()).isTrue();
        assertThat(calls(READINGS)).isEmpty();
        assertThat(fetched(voice(id, 2).data().path("url").asString())).isEqualTo("200 a voice");
        assertThat(calls(READINGS).getFirst().body().at("/input/text").asString())
                .isEqualTo("I think really");
        // Kept, so Polly may be gone by now.
        AI.answer = call -> AiServer.error(503, "READING_OFF");
        assertThat(voice(id, 2).status()).isEqualTo(200);
        assertThat(calls(READINGS)).hasSize(1);
        // Silence has no better version.
        assertThat(voice(id, 3).status()).isEqualTo(404);
        assertThat(voice(id, 4).status()).isEqualTo(404);
    }

    @Test
    void withoutPollyEverythingElseWorks() {
        String id = gradedSession();
        AI.answer = call -> AiServer.error(503, "READING_OFF");
        assertThat(voice(id, 2).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        assertThat(read(id).at("/answers/0/feedback/better").asString())
                .isEqualTo("I think really");
        AI.answer = SpeakingAnswerTest::all;
        assertThat(voice(id, 2).status()).isEqualTo(200);
    }

    // What both sides agreed on

    @Test
    void theContractIsAccepted() throws Exception {
        var gradings = contract("speaking-gradings");
        var again = contract("speaking-tries");
        AI.answer =
                call ->
                        switch (call.path()) {
                            case TRIES -> AiServer.ok(again.path("result"));
                            case READINGS -> read(call);
                            default -> AiServer.ok(gradings.path("result"));
                        };
        String id = id(begun());
        entered(id);
        said(id, 2, "I live in Hanoi with my parent");
        said(id, 5, "");
        end(id, "COMPLETED");
        awaitGrading(id, "/grading/answers", "SUCCEEDED");
        assertThat(read(id).at("/grading/weakestTurn").asInt()).isEqualTo(2);
        send("learner", id, 2, uploaded(id, 2));
        var heard = awaitTry(id, 0, "SUCCEEDED");
        assertThat(heard.path("seconds").asDouble()).isEqualTo(6.4);
        assertThat(heard.at("/measures/weakWords/0").asString()).isEqualTo("parents");
        voice(id, 2);

        for (var pair :
                List.of(
                        List.of(GRADINGS, gradings.path("input")),
                        List.of(TRIES, again.path("input")),
                        List.of(READINGS, again.path("reading")))) {
            var sent = calls((String) pair.get(0)).getFirst().body().path("input");
            assertThat(sent.propertyNames())
                    .containsExactlyInAnyOrderElementsOf(((JsonNode) pair.get(1)).propertyNames());
        }
    }

    private static JsonNode contract(String name) throws IOException {
        return JSON.readTree(
                Files.readString(Path.of("../ai-service/tests/contract/" + name + ".json")));
    }
}
