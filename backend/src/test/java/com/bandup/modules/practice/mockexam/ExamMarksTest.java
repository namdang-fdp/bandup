package com.bandup.modules.practice.mockexam;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

/** Marks follow the clock of the exam, as the answers do. */
class ExamMarksTest extends MockExamTestBase {
    private Reply mark(String exam, String section, int revision, String more) {
        return api.send(
                "PUT",
                ATTEMPTS + "/" + exam + "/sections/" + section + "/marks",
                "learner",
                "{\"revision\":%d,\"scratch\":\"nháp\"%s}".formatted(revision, more));
    }

    private Reply mark(String exam, String section, int revision) {
        return mark(exam, section, revision, "");
    }

    private static void refused(Reply reply, String code) {
        assertThat(reply.status()).as(reply.body().toString()).isBetween(400, 409);
        assertThat(reply.error()).isEqualTo(code);
    }

    @Test
    void onlyTheOpenPartTakesMarks() {
        String test = fullTest();
        var reading = parts(test, "READING");
        var writing = parts(test, "WRITING");
        String exam = begun("learner", test);
        refused(mark(exam, writing.getFirst(), 0), "EXAM_PART_CLOSED");
        refused(mark(exam, reading.getFirst(), 0), "EXAM_PART_CLOSED");
        refused(mark(exam, parts(test, "LISTENING").getFirst(), 0), "INVALID_REQUEST");

        handIn("learner", exam, "LISTENING");
        refused(mark(exam, reading.getFirst(), 0), "EXAM_ON_BREAK");
        act("learner", exam, "continue");
        for (String part : reading) assertThat(mark(exam, part, 0).status()).isEqualTo(200);
        refused(mark(exam, reading.getFirst(), 0), "MARKS_CHANGED");
        refused(
                mark(
                        exam,
                        reading.getFirst(),
                        1,
                        ",\"words\":[{\"text\":\"a\",\"sentence\":\"\",\"start\":0}]"),
                "INVALID_REQUEST");
        assertThat(read("learner", exam, "/marks").status()).isEqualTo(200);

        handIn("learner", exam, "READING");
        act("learner", exam, "continue");
        refused(mark(exam, reading.getFirst(), 1), "EXAM_PART_CLOSED");
        for (String part : writing) assertThat(mark(exam, part, 0).status()).isEqualTo(200);
        handIn("learner", exam, "WRITING");
        refused(mark(exam, reading.getFirst(), 1), "EXAM_CLOSED");
        refused(mark(exam, writing.getFirst(), 1), "EXAM_CLOSED");
        assertThat(read("learner", exam, "/marks").body().toString()).contains("nháp");
    }

    @Test
    void timeIsUpForMarksToo() {
        String test = fullTest();
        String exam = begun("learner", test);
        handIn("learner", exam, "LISTENING");
        act("learner", exam, "continue");
        String part = parts(test, "READING").getFirst();
        pass(exam, 60 * 60 + 1);
        refused(mark(exam, part, 0), "EXAM_TIME_UP");
        // The part can still be handed in.
        assertThat(handIn("learner", exam, "READING").status()).isEqualTo(200);
    }

    @Test
    void oldMarksWaitUntilTheExamIsOver() {
        String test = fullTest();
        JsonNode before = started("learner", test, "READING_PASSAGE_1");
        assertThat(mark(id(before), parts(test, "READING").getFirst(), 0).status()).isEqualTo(200);
        String exam = begun("learner", test);
        refused(read("learner", id(before), "/marks"), "TEST_UNDER_EXAM");
        through(exam);
        assertThat(read("learner", id(before), "/marks").status()).isEqualTo(200);
    }
}
