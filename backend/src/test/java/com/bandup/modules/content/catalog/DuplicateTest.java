package com.bandup.modules.content.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.job.QuestionPrintJob;
import com.bandup.modules.intake.IntakeTestBase;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

class DuplicateTest extends IntakeTestBase {
    @Autowired QuestionPrintJob job;

    /** Ten questions; the first {@code common} of them are the same in every test. */
    private static ObjectNode reading(String title, int common) {
        var test = json(TestFixtures.toRequest(TestFixtures.vstep(TestKind.PART, Skill.READING)));
        test.put("title", title);
        int number = 0;
        for (var question : test.at("/sections/0/groups/0/questions"))
            ((ObjectNode) question.path("prompt"))
                    .put(
                            "text",
                            "Question %d of a passage about %s"
                                    .formatted(number, number++ < common ? "a river" : title));
        return test;
    }

    private JsonNode checked(ObjectNode... tests) {
        var request = packageOf("TEST", "a");
        for (int i = 0; i < tests.length; i++) with(request, "test " + i, tests[i]);
        return call("POST", "/intake/check", token("learner", false), request.toString())
                .data()
                .path("items");
    }

    private void forgetPrints() {
        jdbc.update("DELETE FROM content.question_print");
        jdbc.update("UPDATE content.test SET prints_version = 0");
    }

    @Test
    void findsATestPublishedBeforeTheMigration() {
        String id = stored(reading("Old", 10), "PUBLISHED");
        forgetPrints();
        assertThat(checked(reading("New", 4)).at("/0/findings")).isEmpty();
        job.run();
        job.run();
        var finding = checked(reading("New", 4)).at("/0/findings/0");
        assertThat(finding.path("code").asString()).isEqualTo("DUPLICATE");
        assertThat(finding.path("blocking").asBoolean()).isFalse();
        assertThat(finding.path("text").asString()).isEqualTo("4/10 · Old");
        assertThat(finding.path("contentId").asString()).isEqualTo(id);
    }

    @Test
    void namesThePublishedTestWithTheMostQuestions() {
        stored(reading("Less", 2), "PUBLISHED");
        stored(reading("More", 6), "PUBLISHED");
        job.run();
        assertThat(checked(reading("New", 5)).at("/0/findings/0/text").asString())
                .isEqualTo("5/10 · More");
    }

    @Test
    void printsATestWhenItIsPublished() {
        String id = draft(reading("Fresh", 3)).path("id").asString();
        api.send("POST", TESTS + "/" + id + "/submit", "reviewer", null);
        assertThat(checked(reading("New", 3)).at("/0/findings"))
                .as("nobody learns what waits for a review")
                .isEmpty();
        String submission =
                jdbc.queryForObject("SELECT id::text FROM content.test_review", String.class);
        var published =
                api.send(
                        "POST",
                        ADMIN_TESTS + "/" + id + "/publish",
                        "reviewer2",
                        "{\"submissionId\":\"" + submission + "\"}");
        assertThat(published.status()).isEqualTo(200);
        assertThat(checked(reading("New", 3)).at("/0/findings")).hasSize(1);
    }

    @Test
    void tellsTheSenderAboutTheirOwnDraft() {
        String id =
                api.send("POST", TESTS, "learner", reading("Mine", 5).toString())
                        .data()
                        .path("id")
                        .asString();
        var findings = checked(reading("New", 4)).at("/0/findings");
        assertThat(findings).hasSize(1);
        assertThat(findings.at("/0/code").asString()).isEqualTo("DUPLICATE_OWN");
        assertThat(findings.at("/0/blocking").asBoolean()).isFalse();
        assertThat(findings.at("/0/text").asString()).isEqualTo("4/10 · Mine");
        assertThat(findings.at("/0/contentId").asString()).isEqualTo(id);

        // A draft from before drafts had prints gets them from the job.
        forgetPrints();
        assertThat(checked(reading("New", 4)).at("/0/findings")).isEmpty();
        job.run();
        assertThat(checked(reading("New", 4)).at("/0/findings")).hasSize(1);
    }

    @Test
    void ignoresArchivedTests() {
        String id = stored(reading("Old", 10), "PUBLISHED");
        job.run();
        api.send("POST", ADMIN_TESTS + "/" + id + "/archive", "reviewer2", "{\"note\":\"Old\"}");
        assertThat(checked(reading("New", 4)).at("/0/findings")).isEmpty();
    }

    @Test
    void findsCopiesInsideOnePackage() {
        var items = checked(reading("One", 7), reading("Two", 0), reading("Three", 7));
        assertThat(items.at("/0/findings")).as("the first of them may stay").isEmpty();
        assertThat(items.at("/1/findings")).isEmpty();
        var finding = items.at("/2/findings/0");
        assertThat(finding.path("code").asString()).isEqualTo("DUPLICATE_IN_PACKAGE");
        assertThat(finding.path("text").asString()).isEqualTo("7/10 · One");
        assertThat(finding.path("contentId").isNull()).isTrue();
    }
}
