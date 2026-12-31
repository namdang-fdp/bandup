package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Value;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Learners with a plan who speak, and a stand-in for ai-service on both sides. */
public abstract class SpeakingTestBase extends PracticeApiTestBase {
    protected static final String SESSIONS = "/speaking/sessions";
    protected static final HttpClient HTTP = HttpClient.newHttpClient();

    @Value("${local.server.port}")
    int internalPort;

    @BeforeEach
    void subscribeSpeakers() {
        AI.reset();
        jdbc.update("DELETE FROM platform.event_publication");
        for (String table :
                List.of(
                        "feature_hold",
                        "feature_usage",
                        "subscription",
                        "free_ai_day",
                        "free_ai_claim")) jdbc.update("DELETE FROM billing." + table);
        subscribe("learner", "PRO");
        when(auth.loginId(anyString())).thenAnswer(call -> "login-of-" + call.getArgument(0));
        when(auth.loginActive(anyString(), anyString())).thenReturn(true);
    }

    protected void subscribe(String user, String plan) {
        jdbc.update(
                "INSERT INTO billing.subscription (id, user_id, plan_id, status, source, starts_at, ends_at, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, id, 'ACTIVE', 'PAYMENT', now() - interval '1 day', now() + interval '20 days', now(), now()"
                        + " FROM billing.plan WHERE code = ?",
                userId(user),
                plan);
    }

    protected static ObjectNode vstepSpeaking() {
        return vstep(TestKind.SKILL, Skill.SPEAKING);
    }

    protected Reply begin(String user, String testId, String mode, List<String> parts) {
        var request = JSON.createObjectNode().put("testId", testId).put("mode", mode);
        if (parts != null) request.set("sectionIds", JSON.valueToTree(parts));
        return api.send("POST", SESSIONS, user, request.toString());
    }

    /** A session of the learner over the whole speaking test. */
    protected JsonNode begun() {
        var reply = begin("learner", published(vstepSpeaking()), "EXAM", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data();
    }

    protected Reply of(String user, String method, String session, String step) {
        return api.send(method, SESSIONS + "/" + session + step, user, null);
    }

    protected Reply queue(String user, String session, boolean usePass) {
        return api.send(
                "POST", SESSIONS + "/" + session + "/queue", user, "{\"usePass\":" + usePass + "}");
    }

    /** Asks for a place first, unless the session is LIVE. */
    protected String ticket(String session) {
        var turn = queue("learner", session, false);
        if (turn.status() != 200) assertThat(turn.error()).isEqualTo("SPEAKING_RUNNING");
        var reply = of("learner", "POST", session, "/ticket");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().path("ticket").asString();
    }

    /** What ai-service calls. */
    protected Reply room(String path, Object body) {
        return room(path, body, AiServer.KEY);
    }

    protected Reply room(String path, Object body, String key) {
        var request =
                HttpRequest.newBuilder(
                                URI.create(
                                        "http://localhost:"
                                                + internalPort
                                                + "/internal/v1/speaking"
                                                + path))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
        if (key != null) request.header("Authorization", "Bearer " + key);
        try {
            var response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), JSON.readTree(response.body()));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    protected Reply exchange(String ticket) {
        return room("/tickets/exchange", Map.of("ticket", ticket));
    }

    /** From the ai-service of one side. */
    protected Reply exchange(String ticket, String side) {
        return room("/tickets/exchange", Map.of("ticket", ticket, "side", side));
    }

    /** Enters the room. */
    protected JsonNode entered(String session) {
        var reply = exchange(ticket(session));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    /** No text is silence, and null is something nobody could understand. */
    protected static ObjectNode answer(int turn, String text) {
        var answer =
                JSON.createObjectNode()
                        .put("turn", turn)
                        .put("part", "SPEAKING_PART_1")
                        .put("followUp", false)
                        .put("question", "secret-question?")
                        .put("seconds", 12.5)
                        .put("recorded", false);
        answer.putNull("questionId");
        if (text == null) return answer.putNull("phrases").isObject() ? answer : null;
        List<Object> words = new ArrayList<>();
        int at = 0;
        for (String word : text.split(" "))
            if (!word.isEmpty()) {
                words.add(
                        Map.of("text", word, "offsetMs", at, "durationMs", 300, "accuracy", 80.0));
                at += 400;
            }
        answer.set(
                "phrases",
                JSON.valueToTree(
                        words.isEmpty()
                                ? List.of()
                                : List.of(
                                        Map.of(
                                                "text",
                                                text,
                                                "offsetMs",
                                                0,
                                                "durationMs",
                                                at,
                                                "accuracy",
                                                80.0,
                                                "fluency",
                                                70.0,
                                                "words",
                                                words))));
        return answer;
    }

    protected void said(String session, int turn, String text) {
        var reply = room("/sessions/" + session + "/answers", answer(turn, text));
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    protected Reply end(String session, String reason) {
        return room("/sessions/" + session + "/end", Map.of("reason", reason, "seconds", 300));
    }

    protected JsonNode read(String session) {
        return of("learner", "GET", session, "").data();
    }

    /** "status uses", such as "COMMITTED 1". */
    protected String use(String session) {
        String hold =
                jdbc.queryForObject(
                        "SELECT status FROM billing.feature_hold WHERE request_id = ?::uuid",
                        String.class,
                        session);
        Integer used =
                jdbc.queryForObject(
                        "SELECT coalesce(sum(used_count), 0)::int FROM billing.feature_usage",
                        Integer.class);
        return hold + " " + used;
    }

    /** What ai-service answers to a grading, with a score for each criterion it judges. */
    protected static Map<String, Object> grade(String... codesAndScores) {
        List<Object> criteria = new ArrayList<>();
        for (int i = 0; i < codesAndScores.length; i += 2)
            criteria.add(
                    Map.of(
                            "code", codesAndScores[i],
                            "score", codesAndScores[i + 1],
                            "comment", "secret-comment"));
        return Map.of(
                "promptVersion",
                1,
                "criteria",
                criteria,
                "pronunciation",
                "Tập âm cuối.",
                "feedback",
                Map.of(
                        "summary", "Khá tốt.",
                        "strengths", List.of("Rõ ý."),
                        "corrections", List.of(),
                        "phrases", List.of(),
                        "ignored", List.of()));
    }

    protected static Map<String, Object> vstepGrade() {
        return grade("GRAMMAR", "5.5", "VOCABULARY", "6.0", "FLUENCY", "5.0", "CONTENT", "7.0");
    }
}
