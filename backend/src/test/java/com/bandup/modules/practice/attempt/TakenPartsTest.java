package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

class TakenPartsTest extends PracticeApiTestBase {
    private JsonNode taken(String user) {
        var reply = api.send("GET", ATTEMPTS + "/parts", user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    @Test
    void givesTheLastSubmissionOfEachPartForTheOpenVersion() {
        String old = published(vstep(TestKind.PART, Skill.READING));
        post("learner", id(started("learner", old, "READING")), "submit");
        post("learner", id(started("learner", old, "READING")), "submit");
        started("learner", old, "READING");

        assertThat(taken("learner").size()).isEqualTo(1);
        assertThat(taken("learner").at("/0/partCode").asString()).isEqualTo("READING_PASSAGE_1");
        assertThat(taken("learner").at("/0/maxScore").asInt()).isEqualTo(10);
        assertThat(taken("learner").at("/0/rawScore").asInt()).isZero();
        assertThat(taken("stranger").isEmpty()).isTrue();
        assertThat(api.send("GET", ATTEMPTS + "/parts", null, null).status()).isEqualTo(401);

        String next = published(vstep(TestKind.PART, Skill.READING));
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", old);
        assertThat(taken("learner").isEmpty()).as("no open version").isTrue();
        jdbc.update(
                "UPDATE content.test SET derived_from_test_id = ?::uuid WHERE id = ?::uuid",
                old,
                next);
        assertThat(taken("learner").at("/0/testId").asString()).isEqualTo(next);
    }

    @Test
    void hidesTheScoresOfATestTakenAsAMockExam() {
        String test = published(vstep(TestKind.FULL, null));
        post("learner", id(started("learner", test, "READING")), "submit");
        assertThat(taken("learner").size()).isEqualTo(4);
        var exam =
                api.send(
                        "POST",
                        "/mock-exams",
                        "learner",
                        JSON.createObjectNode().put("testId", test).toString());
        assertThat(exam.status()).as(exam.body().toString()).isEqualTo(201);
        assertThat(taken("learner").isEmpty()).isTrue();
    }
}
