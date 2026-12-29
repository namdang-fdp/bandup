package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.common.erasure.PersonalData;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.UUID;

/** Whoever made the test deleted their account. */
class RemovedTestTest extends PracticeApiTestBase {
    @Autowired List<PersonalData> parts;

    private void erase(String testId) {
        var owner =
                jdbc.queryForObject(
                        "SELECT created_by FROM content.test WHERE id = ?::uuid",
                        UUID.class,
                        testId);
        parts.stream()
                .filter(part -> part.part().equals("content"))
                .findFirst()
                .orElseThrow()
                .erase(owner);
        assertThat(content.exists(UUID.fromString(testId))).isFalse();
    }

    @Test
    void theLearnerKeepsTheScoreAndWhatTheyAnswered() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        var attempt = started("learner", test, "READING");
        String id = id(attempt);
        var question = questions(attempt).getFirst();
        save("learner", id, List.of(picks(question, "A")));
        var before = post("learner", id, "submit").data();
        assertThat(before.path("testRemoved").asBoolean()).isFalse();

        erase(test);

        var reply = read("learner", id, "/result");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        var result = reply.data();
        assertThat(result.path("testRemoved").asBoolean()).isTrue();
        assertThat(result.path("scores")).isEqualTo(before.path("scores"));
        assertThat(result.path("sections").size()).isEqualTo(before.path("sections").size());
        var first = result.at("/sections/0/groups/0/questions/0");
        assertThat(first.path("questionId").asString()).isEqualTo(question);
        assertThat(first.at("/choices/0").asString()).isEqualTo("A");
        assertThat(first.path("answers").isEmpty()).isTrue();

        assertThat(read("learner", id, "").status()).isEqualTo(200);
        assertThat(read("learner", id, "/paper").status()).isEqualTo(404);
        assertThat(post("learner", id, "submit").status()).isEqualTo(200);
        var list = api.send("GET", "/attempts", "learner", null);
        assertThat(list.status()).isEqualTo(200);
        assertThat(list.data().get(0).path("testTitle").isNull()).isTrue();
    }

    @Test
    void anAttemptThatIsStillOpenEnds() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        assertThat(choose("reviewer", "READING", test).status()).isEqualTo(200);
        var placed = place("learner", "READING");
        assertThat(placed.status()).as(placed.body().toString()).isEqualTo(201);
        String id = id(placed.data());

        erase(test);

        // Also before the listener ran nobody gets an error.
        assertThat(api.send("GET", "/placement", "learner", null).status()).isEqualTo(200);
        await().untilAsserted(() ->
                assertThat(read("learner", id, "").data().path("status").asString())
                        .isEqualTo("ABANDONED"));
        await().untilAsserted(() -> assertThat(rows("placement_paper")).isZero());
        assertThat(api.send("GET", "/placement", "learner", null).status()).isEqualTo(200);
        assertThat(place("learner", "READING").error()).isEqualTo("PLACEMENT_NOT_AVAILABLE");
    }
}
