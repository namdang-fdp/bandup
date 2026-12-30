package com.bandup.modules.practice;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.UUID;

/** Catalog tests plus learners who take the published ones. */
public abstract class PracticeApiTestBase extends CatalogApiTestBase {
    protected static final String ATTEMPTS = "/attempts";

    @BeforeEach
    void clearPractice() {
        for (String table :
                List.of(
                        "mock_exam_run",
                        "placement_paper",
                        "sentence_practice",
                        "sentence_try",
                        "clip_sentence",
                        "clip",
                        "score_result",
                        "ai_grading",
                        "speaking_try",
                        "speaking_answer",
                        "speaking_queue",
                        "speaking_session",
                        "examiner",
                        "answer",
                        "attempt_section",
                        "attempt")) jdbc.update("DELETE FROM practice." + table);
    }

    protected static ObjectNode vstep(TestKind kind, Skill skill) {
        return json(TestFixtures.toRequest(TestFixtures.vstep(kind, skill)));
    }

    protected static ObjectNode ielts(TestKind kind, Skill skill) {
        return json(TestFixtures.toRequest(TestFixtures.ielts(kind, skill)));
    }

    protected String published(JsonNode request) {
        return stored(request, "PUBLISHED");
    }

    /** Ids of the parts whose code starts with {@code prefix}, in order. */
    protected List<String> parts(String testId, String prefix) {
        return content.outline(UUID.fromString(testId)).sections().stream()
                .filter(section -> section.partCode().startsWith(prefix))
                .map(section -> section.id().toString())
                .toList();
    }

    protected Reply start(String user, String testId, List<String> sections, Integer seconds) {
        var request = JSON.createObjectNode().put("testId", testId);
        request.set("sectionIds", JSON.valueToTree(sections));
        if (seconds != null) request.put("timeLimitSeconds", seconds);
        return api.send("POST", ATTEMPTS, user, request.toString());
    }

    /** Starts every part whose code starts with {@code prefix} and returns the attempt. */
    protected JsonNode started(String user, String testId, String prefix) {
        var reply = start(user, testId, parts(testId, prefix), null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data();
    }

    protected static String id(JsonNode node) {
        return node.path("id").asString();
    }

    /** Ids of all questions of an attempt, in order. */
    protected static List<String> questions(JsonNode attempt) {
        return attempt.path("sections")
                .valueStream()
                .flatMap(section -> section.path("answers").valueStream())
                .map(answer -> answer.path("questionId").asString())
                .toList();
    }

    protected static ObjectNode picks(String question, String... choices) {
        var item = JSON.createObjectNode().put("questionId", question);
        item.set("choices", JSON.valueToTree(choices));
        return item;
    }

    protected static ObjectNode types(String question, String text) {
        return JSON.createObjectNode().put("questionId", question).put("text", text);
    }

    protected Reply save(String user, String attempt, List<ObjectNode> answers) {
        var request = JSON.createObjectNode();
        request.set("answers", JSON.valueToTree(answers));
        return api.send("PUT", ATTEMPTS + "/" + attempt + "/answers", user, request.toString());
    }

    protected Reply read(String user, String attempt, String suffix) {
        return api.send("GET", ATTEMPTS + "/" + attempt + suffix, user, null);
    }

    protected Reply post(String user, String attempt, String step) {
        return api.send("POST", ATTEMPTS + "/" + attempt + "/" + step, user, null);
    }

    /** Moves the start back, as if the learner had been busy that long. */
    protected void rewind(String attempt, int seconds) {
        jdbc.update(
                "UPDATE practice.attempt SET started_at = started_at - make_interval(secs => ?)"
                        + " WHERE id = ?::uuid",
                seconds,
                attempt);
    }

    /** Makes a test the placement test of a skill, as a reviewer does. */
    protected Reply choose(String user, String skill, String testId) {
        return api.send(
                "PUT",
                "/placement/papers/" + skill,
                user,
                JSON.createObjectNode().put("testId", testId).toString());
    }

    protected Reply place(String user, String skill) {
        return api.send("POST", "/placement/" + skill + "/attempts", user, null);
    }

    protected int rows(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM practice." + table, Integer.class);
    }
}
