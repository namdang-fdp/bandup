package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

@ExtendWith(OutputCaptureExtension.class)
class MarksTest extends PracticeApiTestBase {
    private JsonNode attempt;

    private String begin() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        attempt = started("learner", test, "READING");
        return id(attempt);
    }

    private String section(int index) {
        return attempt.path("sections").path(index).path("sectionId").asString();
    }

    private static ObjectNode marks(int revision) {
        return JSON.createObjectNode().put("revision", revision);
    }

    private static ObjectNode highlight(int start, int end, String note) {
        return JSON.createObjectNode()
                .put("start", start)
                .put("end", end)
                .put("color", "YELLOW")
                .put("note", note);
    }

    private static ObjectNode word(String text) {
        return JSON.createObjectNode()
                .put("text", text)
                .put("sentence", "A short passage.")
                .put("start", 10);
    }

    private static ObjectNode many(String field, List<ObjectNode> items) {
        var marks = marks(0);
        marks.set(field, JSON.valueToTree(items));
        return marks;
    }

    private Reply put(String user, String section, JsonNode marks) {
        return api.send(
                "PUT",
                ATTEMPTS + "/" + id(attempt) + "/sections/" + section + "/marks",
                user,
                marks.toString());
    }

    private Reply put(JsonNode marks) {
        return put("learner", section(0), marks);
    }

    private static void refused(Reply reply, int status, String code) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(status);
        assertThat(reply.error()).isEqualTo(code);
    }

    @Test
    void comeBackAsTheyWereSaved() {
        String id = begin();
        var none = read("learner", id, "/marks").data();
        assertThat(none.size()).isEqualTo(4);
        assertThat(none.path(0).path("revision").asInt(-1)).isZero();
        assertThat(none.path(0).path("highlights").isEmpty()).isTrue();

        var marks = marks(0).put("scratch", "Đoạn 2 nói về giá 🚢");
        marks.set("highlights", JSON.valueToTree(List.of(highlight(10, 24, "tính từ"))));
        marks.set("words", JSON.valueToTree(List.of(word("passage"))));
        marks.set(
                "struck",
                JSON.createObjectNode()
                        .set(
                                "" + questions(attempt).getFirst(),
                                JSON.valueToTree(List.of("A", "C"))));
        var saved = put(marks);
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        assertThat(saved.data().path("revision").asInt()).isEqualTo(1);
        for (String field : List.of("highlights", "scratch", "words", "struck"))
            assertThat(saved.data().path(field)).as(field).isEqualTo(marks.path(field));

        assertThat(put(marks(1)).data().path("scratch").asString()).isEmpty();
        assertThat(put(marks.put("revision", 2)).status()).isEqualTo(200);
        assertThat(post("learner", id, "submit").status()).isEqualTo(200);
        var after = read("learner", id, "/marks").data();
        assertThat(after.path(0).path("scratch")).isEqualTo(marks.path("scratch"));
        assertThat(after.path(0).path("sectionId").asString()).isEqualTo(section(0));
        assertThat(after.path(1).path("revision").asInt(-1)).isZero();
        refused(put(marks(3)), 409, "ATTEMPT_CLOSED");
    }

    @Test
    void anOldCopyGetsTheNewerOneInstead() {
        begin();
        assertThat(put(marks(0).put("scratch", "máy một")).status()).isEqualTo(200);

        var late = put(marks(0).put("scratch", "máy hai"));
        refused(late, 409, "MARKS_CHANGED");
        var newer = late.body().path("error").path("details");
        assertThat(newer.path("revision").asInt()).isEqualTo(1);
        assertThat(newer.path("scratch").asString()).isEqualTo("máy một");
        refused(put(marks(7)), 409, "MARKS_CHANGED");
        assertThat(put(marks(1).put("scratch", "cả hai")).status()).isEqualTo(200);
    }

    @Test
    void onlyOneOfTwoSavesAtOnceWins() throws Exception {
        begin();
        List<Callable<Integer>> calls =
                IntStream.range(0, 6)
                        .<Callable<Integer>>mapToObj(
                                i -> () -> put(marks(0).put("scratch", "bản " + i)).status())
                        .toList();
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            List<Integer> replies = new ArrayList<>();
            for (var one : pool.invokeAll(calls)) replies.add(one.get());
            assertThat(replies).containsOnly(200, 409).containsOnlyOnce(200);
        }
        assertThat(rows("section_marks")).isEqualTo(1);
    }

    @Test
    void nobodyElseReadsOrWritesThem() {
        String id = begin();
        put(marks(0).put("scratch", "riêng của mình"));
        refused(read("someone", id, "/marks"), 404, "NOT_FOUND");
        refused(put("someone", section(0), marks(1)), 404, "NOT_FOUND");
        // Not even who may look after tests.
        refused(read("reviewer", id, "/marks"), 404, "NOT_FOUND");
        assertThat(read(null, id, "/marks").status()).isEqualTo(401);
        assertThat(put(null, section(0), marks(1)).status()).isIn(401, 403);
        refused(put("learner", UUID.randomUUID().toString(), marks(0)), 404, "NOT_FOUND");
    }

    @Test
    void whatIsTooMuchIsRefused() {
        begin();
        var line = highlight(0, 5, "x".repeat(500));
        for (JsonNode full :
                List.of(
                        many("highlights", Collections.nCopies(200, line)),
                        many("words", Collections.nCopies(100, word("w".repeat(80)))),
                        marks(0).put("scratch", "ế".repeat(5000)))) {
            jdbc.update("DELETE FROM practice.section_marks");
            assertThat(put(full).status()).isEqualTo(200);
        }
        jdbc.update("DELETE FROM practice.section_marks");
        for (JsonNode over :
                List.of(
                        many("highlights", Collections.nCopies(201, line)),
                        many("highlights", List.of(highlight(0, 5, "x".repeat(501)))),
                        many("highlights", List.of(highlight(5, 5, ""))),
                        many("highlights", List.of(highlight(-1, 5, ""))),
                        many("words", Collections.nCopies(101, word("w"))),
                        many("words", List.of(word("w".repeat(81)))),
                        many("words", List.of(word(" "))),
                        marks(0).put("scratch", "x".repeat(5001)),
                        marks(0).put("scratch", "a\0b"),
                        marks(0).set(
                                        "struck",
                                        JSON.createObjectNode()
                                                .set(
                                                        UUID.randomUUID().toString(),
                                                        JSON.valueToTree(List.of("A")))),
                        JSON.createObjectNode().put("scratch", "không có revision")))
            refused(put(over), 400, "INVALID_REQUEST");
        assertThat(rows("section_marks")).isZero();
    }

    @Test
    void listeningTakesNoMarks() {
        String test = published(vstep(TestKind.FULL, null));
        attempt = started("learner", test, "LISTENING_PART_1");
        refused(put(marks(0)), 400, "INVALID_REQUEST");
    }

    @Test
    void writingKeepsAnOutlineAndHighlightsOnly() {
        String test = published(vstep(TestKind.SKILL, Skill.WRITING));
        attempt = started("learner", test, "WRITING");
        var marks = marks(0).put("scratch", "Mở bài: cảm ơn");
        marks.set("highlights", JSON.valueToTree(List.of(highlight(0, 5, "ý chính"))));
        var saved = put(marks);
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        for (String field : List.of("highlights", "scratch"))
            assertThat(saved.data().path(field)).as(field).isEqualTo(marks.path(field));
        refused(read("someone", id(attempt), "/marks"), 404, "NOT_FOUND");
        refused(put("someone", section(0), marks(1)), 404, "NOT_FOUND");

        // A question of this very part, so only the kind of mark is wrong.
        var struck = marks(1);
        struck.set(
                "struck",
                JSON.createObjectNode()
                        .set("" + questions(attempt).getFirst(), JSON.valueToTree(List.of("A"))));
        refused(put(struck), 400, "INVALID_REQUEST");
        refused(
                put(many("words", List.of(word("passage"))).put("revision", 1)),
                400,
                "INVALID_REQUEST");

        assertThat(post("learner", id(attempt), "submit").status()).isEqualTo(200);
        var after = read("learner", id(attempt), "/marks").data().path(0);
        assertThat(after.path("scratch")).isEqualTo(marks.path("scratch"));
        assertThat(after.path("revision").asInt()).isEqualTo(1);
    }

    @Test
    void theClockIsTheOneOfTheAnswers() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        attempt = start("learner", test, parts(test, "READING"), 600).data();
        rewind(id(attempt), 620);
        assertThat(put(marks(0)).status()).isEqualTo(200);
        rewind(id(attempt), 20);
        refused(put(marks(1)), 409, "ATTEMPT_EXPIRED");
        // Marks that are refused never stand in the way of handing in.
        assertThat(post("learner", id(attempt), "submit").status()).isEqualTo(200);
    }

    @Test
    void notesAreNeverLogged(CapturedOutput output) {
        begin();
        put(many("highlights", List.of(highlight(0, 5, "bí mật của mình"))));
        put(many("highlights", List.of(highlight(0, 5, "bí mật của mình"))));
        put(many("highlights", List.of(highlight(0, 5, "bí mật của mình".repeat(50)))));
        put(marks(1).put("scratch", "bí mật của mình\0"));
        assertThat(output.getAll()).doesNotContain("bí mật");
    }

    @Test
    void leaveTogetherWithTheAttempt() {
        String id = begin();
        put(marks(0).put("scratch", "nháp"));
        jdbc.update("DELETE FROM practice.answer");
        jdbc.update("DELETE FROM practice.attempt_section WHERE attempt_id = ?::uuid", id);
        assertThat(rows("section_marks")).isZero();
    }
}
