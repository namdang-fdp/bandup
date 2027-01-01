package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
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
    void refusesAStaleSave() throws IOException {
        var created = draft(reading());
        String id = created.path("id").asString();
        assertThat(created.path("editVersion").asInt(-1)).isZero();
        var first = put(id, 0, reading().put("title", "First"));
        assertThat(first.status()).isEqualTo(200);
        assertThat(first.data().path("editVersion").asInt()).isEqualTo(1);

        var files = stored();
        var stale = reading().put("title", "Stale");
        attach(section(stale), "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "sound"));
        var refused = put(id, 0, stale);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.error()).isEqualTo("TEST_CHANGED");
        assertThat(read(id)).isEqualTo(first.data());
        assertThat(stored()).isEqualTo(files);
    }

    @Test
    void countsASaveThatOnlyChangesQuestions() {
        String id = draft(reading()).path("id").asString();
        var request = reading();
        ((ObjectNode) question(request).path("prompt")).put("text", "Another question?");
        put(id, 0, request);
        assertThat(read(id).path("editVersion").asInt()).isEqualTo(1);
        assertThat(put(id, 0, reading()).error()).isEqualTo("TEST_CHANGED");
    }

    @Test
    void parallelSavesKeepOne() throws Exception {
        String id = draft(reading()).path("id").asString();
        Callable<Reply> save = () -> put(id, 0, reading());
        try (var pool = Executors.newFixedThreadPool(2)) {
            List<Integer> statuses = new ArrayList<>();
            for (var future : pool.invokeAll(List.of(save, save)))
                statuses.add(future.get().status());
            assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(read(id).path("editVersion").asInt()).isEqualTo(1);
    }

    @Test
    void requiresTheVersion() {
        String id = draft(reading()).path("id").asString();
        String body = reading().toString();
        for (String query : List.of("", "?editVersion=", "?editVersion=x"))
            assertThat(api.send("PUT", TESTS + "/" + id + query, "reviewer", body).status())
                    .as(query)
                    .isEqualTo(400);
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

    /** The web app starts new tests from these. Its own test writes the file. */
    @Test
    void acceptsWebSkeletons() throws IOException {
        JsonNode skeletons;
        try (var file = getClass().getResourceAsStream("/exam-skeletons.json")) {
            skeletons = JSON.readTree(file);
        }
        assertThat(skeletons.size()).isEqualTo(34);
        for (var skeleton : skeletons) {
            var saved = draft(skeleton);
            var found = problems(saved);
            for (String problem : found)
                assertThat(problem.substring(problem.indexOf(':') + 1))
                        .isIn(
                                "ANSWER",
                                "AUDIO_MISSING",
                                "PASSAGE_MISSING",
                                "PROMPT_MISSING",
                                "OPTION_TEXT_MISSING");
            // Or an empty part would look finished.
            for (int i = 0; i < saved.path("sections").size(); i++) {
                String path = "sections[" + i + "]";
                assertThat(found).as(path).anyMatch(problem -> problem.startsWith(path));
            }
            api.send("DELETE", TESTS + "/" + saved.path("id").asString(), "reviewer", null);
        }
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
        changes.put("unknown topic", r -> r.put("topic", "FOOTBALL"));
        changes.put("unknown difficulty", r -> r.put("difficulty", "B2"));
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

    @Test
    void refusesHugeBodies() {
        var request =
                json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
        String padding = "\"ignored\":[" + "0,".repeat(2_700_000) + "0],";
        String body = "{" + padding + request.toString().substring(1);
        assertThat(api.send("POST", TESTS, "reviewer", body).status()).isEqualTo(400);
        assertThat(count("test")).isZero();
    }

    private String bookAndTopic(String id) {
        return jdbc.queryForObject(
                "SELECT concat_ws('|', t.book, t.book_test, s.topic) FROM content.test t"
                        + " JOIN content.section s ON s.test_id = t.id WHERE t.id = ?::uuid",
                String.class,
                id);
    }

    @Test
    void aSaveThatSaysNothingKeepsTheBookAndTheSubject() {
        var first = reading().put("book", " Cambridge IELTS 14 ").put("bookTest", 2);
        ((ObjectNode) section(first)).put("topic", "NATURE");
        String id = draft(first).path("id").asString();
        assertThat(read(id).path("book").asString()).isEqualTo("Cambridge IELTS 14");
        assertThat(read(id).path("bookTest").asInt()).isEqualTo(2);

        put(id, reading().put("title", "Fixed a typo"));
        assertThat(bookAndTopic(id)).isEqualTo("Cambridge IELTS 14|2|NATURE");

        put(id, reading().put("book", ""));
        assertThat(bookAndTopic(id)).isEqualTo("NATURE");
    }

    @Test
    void theListTellsTheBook() {
        var request = reading().put("book", "Cambridge IELTS 14").put("bookTest", 2);
        stored(request, "PUBLISHED");
        var listed = api.send("GET", "/tests", "learner", null).data().get(0);
        assertThat(listed.path("book").asString()).isEqualTo("Cambridge IELTS 14");
        assertThat(listed.path("bookTest").asInt()).isEqualTo(2);
    }
}
