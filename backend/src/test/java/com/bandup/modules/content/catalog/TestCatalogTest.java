package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import jakarta.persistence.EntityManagerFactory;

import org.hibernate.SessionFactory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

class TestCatalogTest extends CatalogApiTestBase {
    @Autowired EntityManagerFactory factory;

    private static ObjectNode vstep(TestKind kind, Skill skill, String title) {
        return json(TestFixtures.toRequest(TestFixtures.vstep(kind, skill))).put("title", title);
    }

    private List<String> titles(Map<String, String> query) {
        String parameters =
                query.entrySet().stream()
                        .map(e ->
                                e.getKey()
                                        + "="
                                        + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                        .collect(Collectors.joining("&"));
        var reply = api.send("GET", "/tests?" + parameters, "learner", null);
        assertThat(reply.status()).as(parameters).isEqualTo(200);
        return reply.data().valueStream().map(t -> t.path("title").asString()).toList();
    }

    @Test
    void needsASession() {
        String id = stored(vstep(TestKind.PART, Skill.READING, "One"), "PUBLISHED");
        for (String path : List.of("/tests", "/tests/" + id)) {
            assertThat(api.send("GET", path, null, null).status()).as(path).isEqualTo(401);
            assertThat(api.send("GET", path, "learner", null).status()).as(path).isEqualTo(200);
        }
        // Learners get the questions only by starting an attempt (BAND-22).
        assertThat(api.send("GET", "/tests/" + id + "/paper", "learner", null).status())
                .isEqualTo(404);
    }

    @Test
    void neverLeaksSecrets() throws IOException {
        var request = json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.FULL, null)));
        request.put("sourceRef", "SECRET-source");
        for (var section : request.path("sections")) {
            ((ObjectNode) section)
                    .withObjectProperty("content")
                    .put("transcript", "SECRET-section");
            for (var group : section.path("groups")) {
                ((ObjectNode) group.path("content")).put("transcript", "SECRET-group");
                for (var question : group.path("questions")) {
                    ((ObjectNode) question).putArray("answers").add("SECRET-answers");
                    ((ObjectNode) question)
                            .putObject("explanation")
                            .put("vi", "SECRET-vi")
                            .put("en", "SECRET-en");
                }
            }
        }
        attach(request.at("/sections/0"), "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "hi"));
        String id = stored(request, "PUBLISHED");

        var paper = paper(id);
        for (var seen :
                List.of(
                        api.send("GET", "/tests", "learner", null).body(),
                        api.send("GET", "/tests/" + id, "learner", null).body(),
                        paper)) {
            assertThat(seen.toString()).contains("Bộ đề tự soạn").doesNotContain("SECRET-");
            for (String field :
                    List.of(
                            "answers",
                            "answerKey",
                            "explanation",
                            "transcript",
                            "sourceRef",
                            "sourceType",
                            "createdBy",
                            "problems",
                            "objectKey")) assertThat(seen.findValue(field)).as(field).isNull();
        }
        assertThat(ObjectStorageTest.get(paper.at("/sections/0/media/0/url").asString()).text())
                .isEqualTo("hi");
        assertThat(read(id).toString())
                .contains(
                        "SECRET-source",
                        "SECRET-section",
                        "SECRET-group",
                        "SECRET-answers",
                        "SECRET-vi",
                        "SECRET-en");
    }

    @Test
    void filtersByTopicAndDifficulty() {
        stored(
                vstep(TestKind.PART, Skill.READING, "Rivers")
                        .put("topic", "NATURE")
                        .put("difficulty", "HARD"),
                "PUBLISHED");
        stored(
                vstep(TestKind.PART, Skill.READING, "Forests")
                        .put("topic", "NATURE")
                        .put("difficulty", "EASY"),
                "PUBLISHED");
        String unsaid =
                stored(
                        vstep(TestKind.PART, Skill.READING, "Unsaid")
                                .putNull("topic")
                                .putNull("difficulty"),
                        "PUBLISHED");
        assertThat(titles(Map.of())).hasSize(3);
        assertThat(titles(Map.of("topic", "NATURE")))
                .containsExactlyInAnyOrder("Rivers", "Forests");
        assertThat(titles(Map.of("topic", "NATURE", "difficulty", "EASY")))
                .containsExactly("Forests");
        assertThat(titles(Map.of("difficulty", "MEDIUM"))).isEmpty();
        var overview = api.send("GET", "/tests/" + unsaid, "learner", null).data();
        assertThat(overview.path("topic").isNull()).isTrue();
        assertThat(api.send("GET", "/tests?topic=FOOTBALL", "learner", null).status())
                .isEqualTo(400);
    }

    @Test
    void hidesUnpublished() {
        var unknown = api.send("GET", "/tests/" + unknownId(), "learner", null);
        assertThat(unknown.status()).isEqualTo(404);
        for (String status : List.of("DRAFT", "IN_REVIEW")) {
            String id = stored(vstep(TestKind.PART, Skill.READING, status), status);
            assertThat(api.send("GET", "/tests/" + id, "learner", null)).isEqualTo(unknown);
            assertThatThrownBy(() -> paper(id))
                    .isInstanceOf(ApiException.class)
                    .hasMessage("Resource not found");
        }
        assertThat(titles(Map.of())).isEmpty();
    }

    @Test
    void archivedStaysReadable() {
        String id = stored(vstep(TestKind.PART, Skill.READING, "Old"), "ARCHIVED");
        assertThat(titles(Map.of())).isEmpty();
        assertThat(api.send("GET", "/tests/" + id, "learner", null).status()).isEqualTo(200);
        assertThat(paper(id).path("title").asString()).isEqualTo("Old");
    }

    @Test
    void describesTheTestBeforeItStarts() {
        String id =
                stored(
                        json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.FULL, null))),
                        "PUBLISHED");
        var overview = api.send("GET", "/tests/" + id, "learner", null).data();
        assertThat(overview.path("description").asString()).isEqualTo("Dùng cho kiểm thử");
        assertThat(overview.path("durationSeconds").asInt()).isEqualTo(3600);
        assertThat(overview.path("skills").toString())
                .isEqualTo("[\"LISTENING\",\"READING\",\"WRITING\",\"SPEAKING\"]");
        assertThat(
                        overview.path("sections")
                                .valueStream()
                                .map(s -> s.path("questionCount").asInt()))
                .containsExactly(10, 10, 10, 10, 14, 13, 13, 1, 1, 4, 1, 4);
        assertThat(overview.toString()).doesNotContain("passage", "Shared text", "Question 1");
        var summary = api.send("GET", "/tests", "learner", null).data().get(0);
        assertThat(summary.path("skills")).isEqualTo(overview.path("skills"));
        assertThat(summary.path("publishedAt")).isEqualTo(overview.path("publishedAt"));
    }

    @Test
    void filtersAndPaginates() {
        stored(vstep(TestKind.PART, Skill.READING, "Giảm 100% lỗi"), "PUBLISHED");
        stored(vstep(TestKind.PART, Skill.WRITING, "Giảm 1000 lỗi"), "PUBLISHED");
        stored(vstep(TestKind.SKILL, Skill.READING, "ĐỌC HIỂU a_b"), "PUBLISHED");
        stored(
                json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.FULL, null)))
                        .put("title", "Full axb"),
                "PUBLISHED");
        assertThat(titles(Map.of()))
                .containsExactly("Full axb", "ĐỌC HIỂU a_b", "Giảm 1000 lỗi", "Giảm 100% lỗi");
        assertThat(titles(Map.of("examCode", "IELTS"))).containsExactly("Full axb");
        assertThat(titles(Map.of("kind", "PART"))).hasSize(2);
        assertThat(titles(Map.of("skill", "READING")))
                .containsExactly("Full axb", "ĐỌC HIỂU a_b", "Giảm 100% lỗi");
        assertThat(titles(Map.of("skill", "READING", "examCode", "VSTEP", "kind", "SKILL")))
                .containsExactly("ĐỌC HIỂU a_b");
        assertThat(titles(Map.of("title", "100%"))).containsExactly("Giảm 100% lỗi");
        assertThat(titles(Map.of("title", "a_b"))).containsExactly("ĐỌC HIỂU a_b");
        assertThat(titles(Map.of("title", "đọc hiểu"))).containsExactly("ĐỌC HIỂU a_b");
        assertThat(titles(Map.of("title", "doc hieu"))).isEmpty();

        jdbc.update("UPDATE content.test SET published_at = now()");
        var second = api.send("GET", "/tests?page=1&size=3", "learner", null);
        assertThat(second.body().path("meta").toString())
                .isEqualTo("{\"page\":1,\"size\":3,\"total\":4}");
        assertThat(titles(Map.of("page", "0", "size", "3")))
                .doesNotContain(second.data().at("/0/title").asString())
                .hasSize(3);
        for (String bad :
                List.of("size=101", "size=0", "page=-1", "page=x", "skill=MATH", "title=%00"))
            assertThat(api.send("GET", "/tests?" + bad, "learner", null).status())
                    .as(bad)
                    .isEqualTo(400);
    }

    @Test
    void paperKeepsOrder() {
        var request = vstep(TestKind.SKILL, Skill.LISTENING, "Ordered");
        var paper = paper(stored(request, "PUBLISHED"));
        assertThat(values(paper, "partCode")).isEqualTo(values(request, "partCode"));
        assertThat(values(paper, "number")).isEqualTo(values(request, "number"));
        assertThat(values(paper, "key")).isEqualTo(values(request, "key"));
        assertThat(paper.at("/sections/0/groups/0/text").asString()).isEqualTo("Shared text");
        assertThat(paper.at("/sections/0/groups/0/questions/2/text").asString())
                .isEqualTo("Question 3");
    }

    private static List<String> values(JsonNode test, String field) {
        return test.findValues(field).stream().map(JsonNode::asString).toList();
    }

    @Test
    void readsAFullPaperWithFewQueries() {
        String id = stored(vstep(TestKind.FULL, null, "Full"), "PUBLISHED");
        var statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        try {
            statistics.clear();
            paper(id);
            assertThat(statistics.getPrepareStatementCount()).isBetween(1L, 11L);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }
}
