package com.bandup.modules.practice.mockexam;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Where the answer stands in the passage is an answer itself. */
class EvidenceTest extends MockExamTestBase {
    private static final String SENTENCE = "The last ferry left **before** the storm.";

    /** The first reading question says in its explanation where the answer is. */
    private String quoting() {
        var request = vstep(TestKind.FULL, Skill.READING);
        var section =
                request.path("sections")
                        .valueStream()
                        .filter(one -> one.path("partCode").asString().equals("READING_PASSAGE_1"))
                        .findFirst()
                        .orElseThrow();
        ((ObjectNode) section.path("content"))
                .put("passage", "# Bến cũ\n\nNobody waved. " + SENTENCE + " It rained.");
        var question = section.path("groups").path(0).path("questions").path(0);
        ((ObjectNode) question.path("explanation"))
                .put("vi", "Bài viết “left before the storm” nên chọn B.");
        return published(request);
    }

    private static JsonNode evidence(JsonNode result, int question) {
        return result.at("/sections/0/groups/0/questions/" + question + "/evidence");
    }

    @Test
    void isInTheResultOnly() {
        String test = quoting();
        String attempt = id(started("learner", test, "READING_PASSAGE_1"));
        for (String suffix : new String[] {"", "/paper", "/marks", "/result"})
            assertThat(read("learner", attempt, suffix).body().toString())
                    .as(suffix)
                    .doesNotContain("evidence", "chọn B");

        var result = post("learner", attempt, "submit").data();
        String text = "Bến cũ\nNobody waved. The last ferry left before the storm. It rained.";
        int start = text.indexOf("The last");
        assertThat(evidence(result, 0).toString())
                .isEqualTo(
                        "[{\"start\":%d,\"end\":%d}]".formatted(start, text.indexOf(" It rained")));
        assertThat(evidence(result, 1).isArray()).isTrue();
        assertThat(evidence(result, 1).isEmpty()).isTrue();
        assertThat(evidence(read("learner", attempt, "/result").data(), 0))
                .isEqualTo(evidence(result, 0));
    }

    @Test
    void waitsWhileTheTestIsAMockExam() {
        String test = quoting();
        String attempt = id(started("learner", test, "READING_PASSAGE_1"));
        post("learner", attempt, "submit");
        String exam = begun("learner", test);

        for (String step : new String[] {"LISTENING", "READING", "WRITING"}) {
            act("learner", exam, "continue");
            for (var reply :
                    new Reply[] {
                        read("learner", attempt, "/result"),
                        post("learner", attempt, "submit"),
                        read("learner", exam, ""),
                        read("learner", exam, "/marks"),
                        read("learner", exam, "/result"),
                        look("learner", exam, ""),
                        look("learner", exam, "/paper"),
                        look("learner", exam, "/result")
                    }) assertThat(reply.body().toString()).doesNotContain("evidence", "chọn B");
            handIn("learner", exam, step);
        }
        assertThat(read("learner", exam, "/result").body().toString()).contains("\"evidence\"");
        assertThat(evidence(read("learner", attempt, "/result").data(), 0).size()).isEqualTo(1);
    }
}
