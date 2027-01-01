package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;

/** The list of parts to practise, and naming them. */
class TestPartsTest extends CatalogApiTestBase {
    private static ObjectNode ielts(TestKind kind, Skill skill, String title) {
        var test = json(TestFixtures.toRequest(TestFixtures.ielts(kind, skill)));
        return test.put("title", title);
    }

    private static ObjectNode listening(String title) {
        return ielts(TestKind.SKILL, Skill.LISTENING, title);
    }

    private JsonNode list() {
        var reply = api.send("GET", "/tests/parts?examCode=IELTS", "learner", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private List<String> titles() {
        return list().valueStream().map(test -> test.path("title").asString()).toList();
    }

    private Reply name(String user, String test, String section, String body) {
        return api.send("PATCH", ADMIN_TESTS + "/" + test + "/parts/" + section, user, body);
    }

    private String section(String testId) {
        return jdbc.queryForObject(
                "SELECT id::text FROM content.section WHERE test_id = ?::uuid AND order_index = 0",
                String.class,
                testId);
    }

    @Test
    void listsPublishedPartsWithoutSpeakingOrPassages() {
        stored(ielts(TestKind.FULL, null, "Full"), "PUBLISHED");
        stored(listening("Draft"), "DRAFT");

        var tests = list();
        assertThat(titles()).containsExactly("Full");
        var parts = tests.at("/0/parts");
        assertThat(parts.valueStream().map(part -> part.path("skill").asString()).distinct())
                .containsExactly("LISTENING", "READING", "WRITING");
        assertThat(parts.at("/4/partCode").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(parts.at("/4/questionTypes").toString())
                .isEqualTo("[\"TRUE_FALSE_NOT_GIVEN\",\"SHORT_ANSWER\"]");
        assertThat(tests.toString()).doesNotContain("passage\"", "transcript", "answers");
        assertThat(api.send("GET", "/tests/parts?examCode=IELTS", null, null).status())
                .isEqualTo(401);
        assertThat(api.send("GET", "/tests/parts", "learner", null).status()).isEqualTo(400);
    }

    @Test
    void listsOnlySpeakingPartsWhenAskedFor() {
        stored(listening("No speaking"), "PUBLISHED");
        stored(ielts(TestKind.FULL, null, "Full"), "PUBLISHED");

        var tests = api.send("GET", "/tests/parts?examCode=IELTS&speaking=true", "learner", null);
        assertThat(tests.data().findValuesAsString("title"))
                .contains("Full")
                .doesNotContain("No speaking");
        assertThat(tests.data().findValuesAsString("skill")).containsOnly("SPEAKING");
    }

    @Test
    void hidesATestWhoseQuestionsAreAllInAnother() {
        stored(listening("Same as in the full one"), "PUBLISHED");
        stored(ielts(TestKind.FULL, null, "Full"), "PUBLISHED");
        assertThat(titles()).containsExactly("Full");
        // Without prints nothing can be told.
        jdbc.update("DELETE FROM content.question_print");
        jdbc.update("UPDATE content.test SET prints_version = 0");
        assertThat(titles()).containsExactly("Full", "Same as in the full one");
    }

    @Test
    void keepsTheFirstOfTwoEqualTests() {
        stored(listening("First"), "PUBLISHED");
        stored(listening("Second"), "PUBLISHED");
        assertThat(titles()).containsExactly("First");
    }

    @Test
    void namesAPartOfAPublishedTest() {
        String test = stored(listening("Paper"), "PUBLISHED");
        String part = section(test);
        String body = "{\"title\":\" Bus times \",\"topic\":\"TRAVEL\"}";
        assertThat(name(null, test, part, body).status()).isEqualTo(401);
        assertThat(name("learner", test, part, body).status()).isEqualTo(403);
        var questions = paper(test).at("/sections/0/groups");

        assertThat(name("reviewer", test, part, body).status()).isEqualTo(204);

        assertThat(list().at("/0/parts/0/title").asString()).isEqualTo("Bus times");
        assertThat(list().at("/0/parts/0/topic").asString()).isEqualTo("TRAVEL");
        assertThat(paper(test).at("/sections/0/groups").findValuesAsString("text"))
                .isEqualTo(questions.findValuesAsString("text"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT detail FROM control.admin_action"
                                        + " WHERE action = 'PART_UPDATED' AND target_id = ?::uuid",
                                String.class,
                                test))
                .isEqualTo("LISTENING_PART_1");

        assertThat(name("reviewer", test, part, "{\"topic\":\"FOOTBALL\"}").status())
                .isEqualTo(400);
        assertThat(name("reviewer", test, unknownId(), body).status()).isEqualTo(404);
        String draft = stored(listening("Draft"), "DRAFT");
        assertThat(name("reviewer", draft, section(draft), body).status()).isEqualTo(404);

        assertThat(name("reviewer", test, part, "{}").status()).isEqualTo(204);
        assertThat(list().at("/0/parts/0/topic").isNull()).isTrue();
    }

    @Test
    void keepsTheTopicThroughANewVersionAndItsSaves() {
        String test = stored(listening("Paper"), "PUBLISHED");
        assertThat(name("reviewer", test, section(test), "{\"topic\":\"WORK\"}").status())
                .isEqualTo(204);
        var revision = api.send("POST", ADMIN_TESTS + "/" + test + "/revisions", "reviewer", null);
        assertThat(revision.status()).isEqualTo(201);
        String next = revision.data().path("id").asString();
        assertThat(put(next, listening("Paper")).status()).isEqualTo(200);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT topic FROM content.section"
                                        + " WHERE test_id = ?::uuid AND order_index = 0",
                                String.class,
                                next))
                .isEqualTo("WORK");
    }
}
