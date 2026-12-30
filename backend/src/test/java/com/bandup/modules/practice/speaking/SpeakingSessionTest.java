package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.identity.event.AccountLockedEvent;
import com.bandup.modules.practice.speaking.job.RecordingRetentionJob;
import com.bandup.modules.practice.speaking.job.SpeakingUpkeepJob;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.stream.Stream;

import okhttp3.Request;

@ExtendWith(OutputCaptureExtension.class)
class SpeakingSessionTest extends SpeakingTestBase {
    @Autowired SpeakingUpkeepJob upkeep;
    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;
    @Autowired RecordingRetentionJob retention;

    @Test
    void endsWhenTheAccountIsLocked() {
        String id = id(begun());
        entered(id);
        transaction.executeWithoutResult(status ->
                events.publishEvent(
                        new AccountLockedEvent(
                                UUID.randomUUID(), UUID.fromString(userId("learner")))));
        await().untilAsserted(
                        () -> assertThat(read(id).path("status").asString()).isNotEqualTo("LIVE"));
        assertThat(read(id).path("endReason").asString()).isEqualTo("REVOKED");
        assertThat(use(id)).isEqualTo("RELEASED 0");
    }

    @Test
    void fromTheFirstClickToTheScore(CapturedOutput output) {
        AI.answer = call -> AiServer.ok(vstepGrade());
        var session = begun();
        String id = id(session);
        assertThat(session.path("status").asString()).isEqualTo("CREATED");
        assertThat(session.path("partCodes")).hasSize(3);
        assertThat(session.path("complete").asBoolean()).isTrue();
        assertThat(session.path("maxSeconds").asInt()).isEqualTo(900);
        assertThat(use(id)).isEqualTo("HELD 1");

        String ticket = ticket(id);
        var plan = exchange(ticket).data();
        assertThat(plan.path("sessionId").asString()).isEqualTo(id);
        assertThat(plan.path("parts")).hasSize(3);
        assertThat(plan.path("resumed").asBoolean()).isFalse();
        assertThat(read(id).path("status").asString()).isEqualTo("LIVE");

        said(id, 2, "I live secret-answer here");
        said(id, 3, "");
        said(id, 4, null);
        // ai-service repeats what it is not sure of.
        said(id, 2, "something else");
        assertThat(end(id, "COMPLETED").status()).isEqualTo(200);
        assertThat(end(id, "FAILED").status()).isEqualTo(200);
        assertThat(use(id)).isEqualTo("COMMITTED 1");

        await().atMost(Duration.ofSeconds(30))
                .until(() -> read(id).at("/grading/status").asString("").equals("SUCCEEDED"));
        var result = read(id);
        assertThat(result.path("status").asString()).isEqualTo("ENDED");
        assertThat(result.path("endReason").asString()).isEqualTo("COMPLETED");
        assertThat(result.path("answers")).hasSize(3);
        assertThat(result.at("/answers/0/phrases/0/words")).hasSize(4);
        assertThat(result.at("/answers/1/phrases").isEmpty()).isTrue();
        assertThat(result.at("/answers/2/phrases").isNull()).isTrue();
        // Four words of 80: 6 points for the pronunciation, in the order of the rubric.
        assertThat(
                        result.at("/grading/criteria")
                                .valueStream()
                                .map(c -> c.path("code").asString() + c.path("score").asDouble()))
                .containsExactly(
                        "GRAMMAR5.5",
                        "VOCABULARY6.0",
                        "PRONUNCIATION6.0",
                        "FLUENCY5.0",
                        "CONTENT7.0");
        assertThat(result.at("/grading/score").asDouble()).isEqualTo(6.0);
        assertThat(result.at("/measures/words").asInt()).isEqualTo(4);

        var sent = AI.calls.getFirst();
        assertThat(sent.path()).isEqualTo("/internal/v1/speaking-gradings");
        // What nobody understood is no silence of the learner.
        assertThat(sent.body().at("/input/answers")).hasSize(2);
        assertThat(sent.body().at("/input/answers/0/answer").asString()).contains("secret-answer");
        assertThat(sent.body().at("/input/answers/1/answer").asString()).isEmpty();

        var row = api.send("GET", SESSIONS, "learner", null).data().get(0);
        assertThat(row.path("score").asDouble()).isEqualTo(6.0);
        assertThat(row.path("maxScore").asInt()).isEqualTo(10);
        assertThat(output)
                .doesNotContain("secret-answer")
                .doesNotContain("secret-question")
                .doesNotContain("secret-comment")
                .doesNotContain(ticket);
    }

    // Tickets

    @Test
    void aTicketOpensTheRoomOnce() {
        String id = id(begun());
        String first = ticket(id);
        String second = ticket(id);
        // A new one ends the last one.
        assertThat(exchange(first).error()).isEqualTo("TICKET_INVALID");
        assertThat(exchange(second).status()).isEqualTo(200);
        assertThat(exchange(second).status()).isEqualTo(403);
        assertThat(exchange("a".repeat(43)).error()).isEqualTo("TICKET_INVALID");
        assertThat(exchange("short").status()).isEqualTo(400);
        // Coming back.
        assertThat(entered(id).path("resumed").asBoolean()).isTrue();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.speaking_session WHERE ticket_hash = ?",
                                Integer.class,
                                second))
                .isZero();
    }

    @Test
    void ofTwoExchangesAtOnceOneWins() throws Exception {
        String ticket = ticket(id(begun()));
        var together = new CyclicBarrier(8);
        try (var pool = Executors.newFixedThreadPool(8)) {
            var replies =
                    pool.invokeAll(
                            Stream.<Callable<Integer>>generate(() ->
                                            () -> {
                                                together.await();
                                                return exchange(ticket).status();
                                            })
                                    .limit(8)
                                    .toList());
            var statuses = new ArrayList<Integer>();
            for (var reply : replies) statuses.add(reply.get());
            assertThat(statuses).containsOnlyOnce(200);
            assertThat(statuses.stream().filter(status -> status == 403)).hasSize(7);
        }
    }

    @Test
    void aTicketIsShortLived() {
        String id = id(begun());
        String ticket = ticket(id);
        jdbc.update(
                "UPDATE practice.speaking_session SET ticket_expires_at = now() - interval '1 second'");
        assertThat(exchange(ticket).error()).isEqualTo("TICKET_INVALID");
        assertThat(read(id).path("status").asString()).isEqualTo("CREATED");
    }

    @Test
    void onlyAiServiceGetsIn() {
        String id = id(begun());
        var body = Map.of("ticket", ticket(id));
        assertThat(room("/tickets/exchange", body, null).status()).isEqualTo(401);
        assertThat(room("/tickets/exchange", body, "wrong").status()).isEqualTo(401);
        assertThat(room("/tickets/exchange", body, "").status()).isEqualTo(401);
        // A learner's cookie is worth nothing there.
        var request =
                HttpRequest.newBuilder(
                                URI.create(
                                        "http://localhost:"
                                                + internalPort
                                                + "/internal/v1/speaking/sessions/"
                                                + id
                                                + "/end"))
                        .header("Cookie", "bandup.session_token=learner")
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString("{\"reason\":\"LEFT\"}"))
                        .build();
        assertThat(sent(request)).isEqualTo(401);
        assertThat(exchange((String) body.get("ticket")).status()).isEqualTo(200);
    }

    private static int sent(HttpRequest request) {
        try {
            return HTTP.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    // Rights

    @Test
    void othersFindNothing() {
        String id = id(begun());
        for (String[] call :
                new String[][] {
                    {"GET", ""},
                    {"POST", "/ticket"},
                    {"POST", "/cancel"},
                    {"POST", "/grading"},
                    {"DELETE", "/recordings"}
                }) {
            assertThat(of("somebody", call[0], id, call[1]).status()).as(call[1]).isEqualTo(404);
            assertThat(of(null, call[0], id, call[1]).status()).as(call[1]).isEqualTo(401);
        }
        assertThat(api.send("GET", SESSIONS, "somebody", null).data()).isEmpty();
    }

    @Test
    void whoLosesAccessMayNotStay() {
        String id = id(begun());
        assertThat(allowed(id)).isFalse();
        entered(id);
        assertThat(allowed(id)).isTrue();

        when(auth.loginActive(anyString(), anyString())).thenReturn(false);
        assertThat(allowed(id)).isFalse();
        when(auth.loginActive(anyString(), anyString())).thenThrow(new IllegalStateException());
        assertThat(room("/sessions/" + id + "/check", Map.of()).status()).isEqualTo(503);
        reset(auth);
        when(auth.loginActive(anyString(), anyString())).thenReturn(true);
        assertThat(allowed(id)).isTrue();

        // The plan ends in the middle of the session.
        jdbc.update("DELETE FROM billing.subscription");
        assertThat(allowed(id)).isFalse();
        assertThat(room("/sessions/" + UUID.randomUUID() + "/check", Map.of()).status())
                .isEqualTo(404);
    }

    private boolean allowed(String session) {
        return room("/sessions/" + session + "/check", Map.of()).data().path("allowed").asBoolean();
    }

    // The use of the plan

    /** The table of the BAND-76 design. */
    @ParameterizedTest
    @CsvSource({
        "COMPLETED, true, ENDED, COMMITTED 1",
        "TIME_UP, true, ENDED, COMMITTED 1",
        "LEFT, true, ENDED, COMMITTED 1",
        "DISCONNECTED, true, ENDED, COMMITTED 1",
        "REVOKED, true, ENDED, COMMITTED 1",
        "COMPLETED, false, ENDED, RELEASED 0",
        "LEFT, false, ENDED, RELEASED 0",
        "FAILED, true, FAILED, RELEASED 0",
    })
    void whatEachEndCosts(String reason, boolean spoke, String status, String use) {
        String id = id(begun());
        entered(id);
        said(id, 2, spoke ? "I think so" : "");
        end(id, reason);
        assertThat(use(id)).isEqualTo(use);
        var session = read(id);
        assertThat(session.path("status").asString()).isEqualTo(status);
        assertThat(session.path("grading").isNull()).isEqualTo(!use.startsWith("COMMITTED"));
        assertThat(of("learner", "POST", id, "/ticket").error()).isEqualTo("SESSION_OVER");
        // Nothing of the sign-in is left.
        assertThat(
                        jdbc.queryForObject(
                                "SELECT num_nonnulls(login_id, ticket_hash) FROM practice.speaking_session",
                                Integer.class))
                .isZero();
    }

    @Test
    void aSessionThatWasNeverEnteredMakesWay() {
        String testId = published(vstepSpeaking());
        String first = id(begin("learner", testId, "EXAM", null).data());
        String second = id(begin("learner", testId, "PRACTICE", null).data());
        assertThat(use(first)).isEqualTo("RELEASED 1");
        assertThat(read(first).path("endReason").asString()).isEqualTo("EXPIRED");

        entered(second);
        var refused = begin("learner", testId, "EXAM", null);
        assertThat(refused.error()).isEqualTo("SPEAKING_RUNNING");
        assertThat(refused.body().at("/error/details/sessionId").asString()).isEqualTo(second);
    }

    @Test
    void givingUpBeforeItBeginsIsFree() {
        String id = id(begun());
        assertThat(of("learner", "POST", id, "/cancel").status()).isEqualTo(204);
        assertThat(of("learner", "POST", id, "/cancel").status()).isEqualTo(204);
        assertThat(use(id)).isEqualTo("RELEASED 0");

        String running = id(begun());
        entered(running);
        assertThat(of("learner", "POST", running, "/cancel").status()).isEqualTo(204);
        assertThat(read(running).path("status").asString()).isEqualTo("LIVE");
    }

    @Test
    void aFreeLearnerTriesOnePartTwice() {
        String testId = published(vstepSpeaking());
        var parts = parts(testId, "SPEAKING");
        assertThat(begin("guest", testId, "EXAM", null).error()).isEqualTo("TRIAL_ONE_PART");
        assertThat(begin("guest", testId, "EXAM", parts.subList(0, 1)).error())
                .isEqualTo("FREE_AI_NOT_CLAIMED");
        jdbc.update(
                "INSERT INTO billing.free_ai_claim (user_id, google_hash, created_at) VALUES (?::uuid, 'x', now())",
                userId("guest"));
        var trial = begin("guest", testId, "EXAM", parts.subList(1, 2));
        assertThat(trial.status()).as(trial.body().toString()).isEqualTo(201);
        assertThat(trial.data().path("maxSeconds").asInt()).isEqualTo(240);
        assertThat(trial.data().path("complete").asBoolean()).isFalse();
        assertThat(trial.data().path("partCodes").get(0).asString()).isEqualTo("SPEAKING_PART_2");

        String id = id(trial.data());
        entered(exchangeable("guest", id));
        said(id, 2, "yes");
        end(id, "COMPLETED");
        String second = id(begin("guest", testId, "EXAM", parts.subList(0, 1)).data());
        entered(exchangeable("guest", second));
        said(second, 2, "yes");
        end(second, "COMPLETED");
        assertThat(begin("guest", testId, "EXAM", parts.subList(0, 1)).error())
                .isEqualTo("QUOTA_EXCEEDED");
    }

    /** The ticket of somebody else than the learner. */
    private String exchangeable(String user, String session) {
        assertThat(queue(user, session, false).status()).isEqualTo(200);
        var reply = of(user, "POST", session, "/ticket");
        assertThat(exchange(reply.data().path("ticket").asString()).status()).isEqualTo(200);
        jdbc.update(
                "UPDATE practice.speaking_session SET user_id = ?::uuid WHERE id = ?::uuid",
                userId("learner"),
                session);
        return session;
    }

    @Test
    void whatCannotBeAsked() {
        String speaking = published(vstepSpeaking());
        String writing = published(vstep(TestKind.SKILL, Skill.WRITING));
        assertThat(begin("learner", writing, "EXAM", null).error()).isEqualTo("NO_SPEAKING_PART");
        assertThat(
                        begin("learner", speaking, "EXAM", List.of(UUID.randomUUID().toString()))
                                .error())
                .isEqualTo("NO_SPEAKING_PART");
        assertThat(begin("learner", UUID.randomUUID().toString(), "EXAM", null).status())
                .isEqualTo(404);
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", speaking);
        assertThat(begin("learner", speaking, "EXAM", null).error()).isEqualTo("TEST_NOT_OPEN");
        assertThat(rows("speaking_session")).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM billing.feature_hold", Integer.class))
                .isZero();
    }

    // What nobody ends

    @Test
    void forgottenSessionsEndByThemselves() {
        String unused = id(begun());
        jdbc.update(
                "UPDATE practice.speaking_session SET created_at = now() - interval '31 minutes'");
        upkeep.run();
        assertThat(use(unused)).isEqualTo("RELEASED 0");

        String live = id(begun());
        entered(live);
        said(live, 2, "I was here");
        upkeep.run();
        assertThat(read(live).path("status").asString()).isEqualTo("LIVE");
        jdbc.update(
                "UPDATE practice.speaking_session SET started_at = now() - interval '26 minutes' WHERE status = 'LIVE'");
        upkeep.run();
        assertThat(read(live).path("endReason").asString()).isEqualTo("EXPIRED");
        assertThat(use(live)).isEqualTo("RELEASED 0");
    }

    // Grading

    @Test
    void aGradingThatFailsCanBeAskedForAgainForFree() {
        // Six criteria are none of this exam.
        AI.answer = call -> AiServer.ok(grade("GRAMMAR", "5.5", "FLUENCY", "6"));
        String id = id(begun());
        entered(id);
        said(id, 2, "I think so");
        end(id, "COMPLETED");
        awaitGrading(id, "FAILED");
        AI.answer = call -> AiServer.ok(vstepGrade());
        // Reading what was said needs no speech.
        noSpeechLeft();
        assertThat(of("learner", "POST", id, "/grading").data().at("/grading/status").asString())
                .isEqualTo("QUEUED");
        awaitGrading(id, "SUCCEEDED");
        assertThat(use(id)).isEqualTo("COMMITTED 1");
        // Asking for more changes nothing.
        assertThat(of("learner", "POST", id, "/grading").status()).isEqualTo(200);
        assertThat(rows("ai_grading")).isEqualTo(2);
    }

    private void awaitGrading(String session, String status) {
        await().atMost(Duration.ofSeconds(30))
                .until(() -> read(session).at("/grading/status").asString("").equals(status));
    }

    @Test
    void silenceIsNotGraded() {
        String id = id(begun());
        entered(id);
        end(id, "COMPLETED");
        assertThat(of("learner", "POST", id, "/grading").error()).isEqualTo("NOTHING_TO_GRADE");
        assertThat(AI.calls).isEmpty();
    }

    // Recordings

    private String recorded() throws Exception {
        String id = id(begun());
        entered(id);
        var url =
                room("/sessions/" + id + "/recordings", Map.of("turn", 2))
                        .data()
                        .path("url")
                        .asString();
        var put =
                HttpRequest.newBuilder(URI.create(url))
                        .header("Content-Type", "audio/mpeg")
                        .PUT(HttpRequest.BodyPublishers.ofString("sound"))
                        .build();
        assertThat(sent(put)).isEqualTo(200);
        assertThat(
                        room("/sessions/" + id + "/answers", answer(2, "yes").put("recorded", true))
                                .status())
                .isEqualTo(200);
        return id;
    }

    /** The way a browser goes, through the proxy. */
    private static String heard(String url) throws IOException {
        try (var reply =
                StorageStack.http().newCall(new Request.Builder().url(url).build()).execute()) {
            return reply.code() + " " + reply.body().string();
        }
    }

    private Reply deleteRecordings(String session) {
        return of("learner", "DELETE", session, "/recordings");
    }

    @Test
    void learnersHearThemselvesAndCanDeleteIt() throws Exception {
        String id = recorded();
        assertThat(deleteRecordings(id).error()).isEqualTo("SPEAKING_RUNNING");
        end(id, "COMPLETED");
        String url = read(id).at("/answers/0/recordingUrl").asString();
        assertThat(heard(url)).isEqualTo("200 sound");

        assertThat(deleteRecordings(id).status()).isEqualTo(204);
        assertThat(deleteRecordings(id).status()).isEqualTo(204);
        var answer = read(id).at("/answers/0");
        assertThat(answer.path("recordingUrl").isNull()).isTrue();
        assertThat(answer.path("phrases")).hasSize(1);
        assertThat(heard(url)).startsWith("404");
    }

    @Test
    void recordingsAreDeletedAfterThirtyDays() throws Exception {
        String id = recorded();
        end(id, "COMPLETED");
        String url = read(id).at("/answers/0/recordingUrl").asString();
        retention.run();
        assertThat(read(id).at("/answers/0/recordingUrl").isNull()).isFalse();
        jdbc.update(
                "UPDATE practice.speaking_answer SET recording_expires_at = recording_expires_at - interval '30 days'");
        retention.run();
        assertThat(read(id).at("/answers/0/recordingUrl").isNull()).isTrue();
        assertThat(heard(url)).startsWith("404");
    }

    /** ai-service sends the same file. */
    @Test
    void theContractIsAccepted() throws Exception {
        var sample =
                JSON.readTree(
                        Files.readString(
                                Path.of("../ai-service/tests/contract/speaking-room.json")));
        String id = id(begun());
        entered(id);
        for (String name : List.of("answer", "unheard"))
            assertThat(room("/sessions/" + id + "/answers", sample.path(name)).status())
                    .as(name)
                    .isEqualTo(200);
        assertThat(read(id).at("/answers/0/phrases/0/words/1/accuracy").asDouble()).isEqualTo(61);
        assertThat(room("/sessions/" + id + "/end", sample.path("end")).status()).isEqualTo(200);
        assertThat(read(id).path("seconds").asInt()).isEqualTo(640);
    }

    @Test
    void whoIsInsideFinishesAfterTheRoomWasSwitchedOff() {
        String session = begun().path("id").asString();
        entered(session);
        level("SPEAKING_ROOM", "OFF");
        assertThat(ticket(session)).as("a lost connection may come back").isNotBlank();
        String test = published(vstepSpeaking());
        assertThat(begin("learner", test, "EXAM", null).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        assertThat(end(session, "COMPLETED").status()).isEqualTo(200);

        level("SPEAKING_ROOM", "EVERYONE");
        String waiting = begun().path("id").asString();
        level("SPEAKING_ROOM", "CHOSEN");
        assertThat(of("learner", "POST", waiting, "/ticket").error())
                .isEqualTo("SPEAKING_UNAVAILABLE");
        choose("SPEAKING_ROOM", "learner");
        assertThat(ticket(waiting)).isNotBlank();
    }

    @Test
    void aRoomIsToldWhichKeysItMayUse() {
        assertThat(entered(id(begun())).path("accounts").toString())
                .isEqualTo("[\"FREE\",\"PAID\"]");
    }

    @Test
    void whoIsInsideFinishesWhenSpeechIsUsedUpAndNobodyElseBegins() {
        String waiting = id(begun());
        noSpeechLeft();
        assertThat(of("learner", "POST", waiting, "/ticket").error())
                .isEqualTo("SPEAKING_UNAVAILABLE");
        limit("SPEECH_HOURS", 2);
        entered(waiting);
        noSpeechLeft();
        // ai-service lets them back into the room that is still open.
        assertThat(entered(waiting).path("accounts").isEmpty()).isTrue();
        assertThat(end(waiting, "COMPLETED").status()).isEqualTo(200);

        int before =
                jdbc.queryForObject("SELECT count(*) FROM billing.feature_hold", Integer.class);
        String test = published(vstepSpeaking());
        assertThat(begin("learner", test, "EXAM", null).error()).isEqualTo("SPEAKING_UNAVAILABLE");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM billing.feature_hold", Integer.class))
                .isEqualTo(before);
    }
}
