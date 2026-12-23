package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

class TestDraftTest extends CatalogApiTestBase {
    private static ObjectNode reading() {
        return json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
    }

    private static List<String> problems(JsonNode draft) {
        return draft.path("problems")
                .valueStream()
                .map(p -> p.path("path").asString() + ":" + p.path("code").asString())
                .toList();
    }

    @Test
    void onlyReviewersPass() {
        String body = reading().toString();
        String id = draft(reading()).path("id").asString();
        String upload = "{\"kind\":\"AUDIO\",\"contentType\":\"audio/mpeg\"}";
        for (String[] call :
                new String[][] {
                    {"POST", TESTS + "/uploads", upload, "200"},
                    {"POST", TESTS, body, "201"},
                    {"GET", TESTS + "/" + id, null, "200"},
                    {"PUT", TESTS + "/" + id, body, "200"}
                }) {
            String as = call[0] + " " + call[1];
            assertThat(api.send(call[0], call[1], null, call[2]).status()).as(as).isEqualTo(401);
            assertThat(api.send(call[0], call[1], "learner", call[2]).status())
                    .as(as)
                    .isEqualTo(403);
            assertThat(api.send(call[0], call[1], "reviewer2", call[2]).status())
                    .as(as)
                    .isEqualTo(Integer.parseInt(call[3]));
        }
    }

    @Test
    void savesAnIncompleteDraft() {
        var request = reading();
        request.put("kind", "SKILL");
        request.putArray("sections");
        var empty = draft(request);
        assertThat(empty.path("status").asString()).isEqualTo("DRAFT");
        assertThat(problems(empty)).containsExactly(":PART_MISSING");

        request = reading();
        ((ObjectNode) request.path("sections").get(0)).put("partCode", "LISTENING_PART_9");
        assertThat(problems(draft(request))).contains("sections[0]:PART_UNKNOWN");

        var bare =
                draft(
                        JSON.readTree(
                                """
                                {"examCode":"IELTS","kind":"PART","title":"Nháp","sourceType":"BOOK",
                                 "sections":[{"partCode":"READING_PASSAGE_1","groups":[
                                   {"questionType":"COMPLETION","questions":[{"number":3,"prompt":{}}]}]}]}
                                """));
        assertThat(problems(bare))
                .contains(":DURATION_MISSING", "sections[0].groups[0].questions[0]:ANSWER");
        assertThat(read(bare.path("id").asString())).isEqualTo(bare);
    }

    @Test
    void replacesTheWholeTree() {
        String id = draft(reading()).path("id").asString();
        var other = json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.SKILL, Skill.WRITING)));
        other.put("title", "  Đề viết  ");
        var saved = put(id, other);
        assertThat(saved.status()).isEqualTo(200);
        var stored = read(id);
        assertThat(stored).isEqualTo(saved.data());
        assertThat(stored.path("title").asString()).isEqualTo("Đề viết");
        assertThat(stored.path("examCode").asString()).isEqualTo("IELTS");
        assertThat(stored.path("sections").valueStream().map(s -> s.path("partCode").asString()))
                .containsExactly("WRITING_TASK_1", "WRITING_TASK_2");
        assertThat(stored.at("/sections/0/skill").asString()).isEqualTo("WRITING");
        assertThat(stored.at("/sections/0/groups/0/questions/0/points").asInt()).isEqualTo(1);
        assertThat(stored.at("/sections/1/groups/0/questions/0/points").asInt()).isEqualTo(2);
        assertThat(count("section")).isEqualTo(2);
        assertThat(count("question")).isEqualTo(2);
    }

    @Test
    void completeFixturesOnlyMissTheirMedia() {
        for (var test :
                List.of(
                        TestFixtures.vstep(TestKind.FULL, null),
                        TestFixtures.ielts(TestKind.FULL, null))) {
            var saved = draft(json(TestFixtures.toRequest(test)));
            assertThat(saved.path("problems").valueStream().map(p -> p.path("code").asString()))
                    .isNotEmpty()
                    .isSubsetOf("AUDIO_MISSING", "IMAGE_MISSING");
            // Every answer, option and text comes back as it was sent.
            var sent = json(TestFixtures.toRequest(test));
            for (String field : List.of("title", "description", "durationSeconds", "sourceRef"))
                assertThat(saved.path(field)).isEqualTo(sent.path(field));
            assertThat(saved.findValues("answers")).isEqualTo(sent.findValues("answers"));
            assertThat(saved.findValues("explanation").getFirst())
                    .isEqualTo(sent.findValues("explanation").getFirst());
            // A missing content object comes back as one with null fields.
            assertThat(texts(saved)).isNotEmpty().isEqualTo(texts(sent));
        }
    }

    private static List<String> texts(JsonNode test) {
        return test.findValues("transcript").stream()
                .filter(JsonNode::isString)
                .map(JsonNode::asString)
                .toList();
    }

    @Test
    void multiResponseEarnsAPointPerAnswer() {
        var saved = draft(json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.FULL, null))));
        assertThat(saved.at("/sections/2/groups/0/questions/0/points").asInt()).isEqualTo(2);
    }

    @Test
    void rejectsMalformedInput() {
        Map<String, Consumer<ObjectNode>> changes = new LinkedHashMap<>();
        for (String field : List.of("examCode", "kind", "title", "sourceType"))
            changes.put("no " + field, r -> r.remove(field));
        changes.put("blank title", r -> r.put("title", "  "));
        changes.put("long title", r -> r.put("title", "x".repeat(201)));
        changes.put("unknown exam", r -> r.put("examCode", "TOEFL"));
        changes.put("zero duration", r -> r.put("durationSeconds", 0));
        changes.put("null section", r -> ((ArrayNode) r.path("sections")).addNull());
        changes.put("21 sections", r -> repeat(r.path("sections"), 21));
        changes.put("no part", r -> section(r).remove("partCode"));
        changes.put("part of no skill", r -> section(r).put("partCode", "MATH"));
        changes.put("null group", r -> ((ArrayNode) section(r).path("groups")).addNull());
        changes.put("21 groups", r -> repeat(section(r).path("groups"), 21));
        changes.put(
                "long passage",
                r -> ((ObjectNode) section(r).path("content")).put("passage", "x".repeat(50_001)));
        changes.put(
                "NUL in the passage",
                r -> ((ObjectNode) section(r).path("content")).put("passage", "a\0b"));
        changes.put(
                "half a surrogate pair",
                r -> ((ObjectNode) section(r).path("content")).put("passage", "HALF"));
        changes.put("no question type", r -> group(r).remove("questionType"));
        changes.put("unknown question type", r -> group(r).put("questionType", "ESSAY"));
        changes.put("41 questions", r -> repeat(group(r).path("questions"), 41));
        changes.put("no number", r -> question(r).remove("number"));
        changes.put("number 0", r -> question(r).put("number", 0));
        changes.put("number 201", r -> question(r).put("number", 201));
        changes.put("no prompt", r -> question(r).remove("prompt"));
        changes.put("null answer", r -> question(r).putArray("answers").addNull());
        changes.put("long answer", r -> question(r).putArray("answers").add("x".repeat(1001)));
        changes.put("13 options", r -> repeat(question(r).at("/prompt/options"), 13));
        changes.put("null option", r -> ((ArrayNode) question(r).at("/prompt/options")).addNull());
        changes.put("null media", r -> media(section(r)).addNull());
        changes.forEach((name, change) -> {
            var request = reading();
            change.accept(request);
            String body = request.toString().replace("HALF", "\\ud83d");
            var reply = api.send("POST", TESTS, "reviewer", body);
            assertThat(reply.status()).as(name).isEqualTo(400);
            assertThat(reply.error()).as(name).isEqualTo("INVALID_REQUEST");
        });
        assertThat(count("test")).isZero();
    }

    @Test
    void unknownTestIsNotFound() {
        assertThat(put(unknownId(), reading()).status()).isEqualTo(404);
        assertThat(api.send("GET", TESTS + "/" + unknownId(), "reviewer", null).status())
                .isEqualTo(404);
        assertThat(put("nope", reading()).status()).isEqualTo(400);
    }

    private static ObjectNode section(ObjectNode request) {
        return (ObjectNode) request.at("/sections/0");
    }

    private static ObjectNode group(ObjectNode request) {
        return (ObjectNode) request.at("/sections/0/groups/0");
    }

    private static ObjectNode question(ObjectNode request) {
        return (ObjectNode) request.at("/sections/0/groups/0/questions/0");
    }

    private static void repeat(JsonNode array, int size) {
        while (array.size() < size) ((ArrayNode) array).add(array.get(0).deepCopy());
    }
}
