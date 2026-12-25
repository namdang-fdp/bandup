package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** Short tests that tell learners where they start. */
class PlacementTest extends PracticeApiTestBase {
    private JsonNode parts(String user) {
        var reply = api.send("GET", "/placement", user, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data().path("parts");
    }

    private String chosen(Skill skill) {
        String test = published(vstep(TestKind.PART, skill));
        assertThat(choose("reviewer", skill.name(), test).status()).isEqualTo(200);
        return test;
    }

    /** Right answers to the first questions, nothing for the rest. */
    private void answer(JsonNode attempt, String test, int right) {
        List<ObjectNode> answers = new ArrayList<>();
        for (var section : content.key(UUID.fromString(test)).sections())
            for (var group : section.groups())
                for (var question : group.questions())
                    if (answers.size() < right)
                        answers.add(picks(question.id().toString(), question.answers().getFirst()));
        assertThat(save("learner", id(attempt), answers).status()).isEqualTo(200);
    }

    @Test
    void goesOnWhereTheLearnerStoppedAndEndsWithAnEstimate() {
        assertThat(parts("learner").size()).isZero();
        assertThat(place("learner", "READING").error()).isEqualTo("PLACEMENT_NOT_AVAILABLE");

        String test = chosen(Skill.READING);
        var ready = parts("learner").get(0);
        assertThat(ready.path("status").asString()).isEqualTo("READY");
        assertThat(ready.path("questionCount").asInt()).isEqualTo(10);
        assertThat(ready.path("durationSeconds").asInt()).isPositive();

        var reply = place("learner", "READING");
        assertThat(reply.status()).isEqualTo(201);
        var attempt = reply.data();
        assertThat(attempt.path("mode").asString()).isEqualTo("PLACEMENT");
        assertThat(attempt.path("deadlineAt").isNull()).isTrue();
        answer(attempt, test, 7);

        // A day later, and meanwhile the reviewer took the paper away.
        rewind(id(attempt), 86_400);
        choose("reviewer", "READING", null);
        var open = parts("learner").get(0);
        assertThat(open.path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(open.path("attemptId").asString()).isEqualTo(id(attempt));
        var again = place("learner", "READING").data();
        assertThat(id(again)).isEqualTo(id(attempt));
        assertThat(again.at("/sections/0/answers/6/choices").size()).isEqualTo(1);
        assertThat(rows("attempt")).isEqualTo(1);

        var result = post("learner", id(attempt), "submit").data();
        var whole =
                result.path("scores")
                        .valueStream()
                        .filter(score -> score.path("sectionId").isNull())
                        .findFirst()
                        .orElseThrow();
        assertThat(whole.path("scaledScore").asDouble()).isEqualTo(7);
        assertThat(whole.path("estimate").asBoolean()).isTrue();
        assertThat(whole.path("scoringPolicy").asString()).isEqualTo("VSTEP_PLACEMENT_V1");
        assertThat(parts("learner").size()).isZero();

        choose("reviewer", "READING", test);
        var done = parts("learner").get(0);
        assertThat(done.path("status").asString()).isEqualTo("DONE");
        assertThat(done.path("score").asDouble()).isEqualTo(7);
        assertThat(place("learner", "READING").error()).isEqualTo("PLACEMENT_TAKEN");
        assertThat(parts("stranger").get(0).path("status").asString()).isEqualTo("READY");

        chosen(Skill.READING);
        assertThat(parts("learner").get(0).path("status").asString()).isEqualTo("READY");
        assertThat(place("learner", "READING").status()).isEqualTo(201);
    }

    @Test
    void startingTwiceAtOnceGivesOneAttempt() throws Exception {
        chosen(Skill.LISTENING);
        // The account itself is created by the first request.
        userId("learner");
        try (var threads = Executors.newFixedThreadPool(6)) {
            Callable<Reply> start = () -> place("learner", "LISTENING");
            var ids = new ArrayList<String>();
            for (var reply : threads.invokeAll(List.of(start, start, start, start, start, start))) {
                assertThat(reply.get().status()).isEqualTo(201);
                ids.add(id(reply.get().data()));
            }
            assertThat(ids).containsOnly(ids.getFirst());
        }
        assertThat(rows("attempt")).isEqualTo(1);
    }

    @Test
    void givingUpAllowsAnotherTryAndPractisingDoesNot() {
        String test = chosen(Skill.READING);
        String first = id(place("learner", "READING").data());
        assertThat(post("learner", first, "abandon").status()).isEqualTo(200);
        assertThat(parts("learner").get(0).path("status").asString()).isEqualTo("READY");
        assertThat(id(place("learner", "READING").data())).isNotEqualTo(first);

        var practice = started("other", test, "READING");
        assertThat(practice.path("mode").asString()).isEqualTo("PRACTICE");
        assertThat(parts("other").get(0).path("status").asString()).isEqualTo("READY");
        var result = post("other", id(practice), "submit").data();
        assertThat(
                        result.path("scores")
                                .valueStream()
                                .allMatch(s -> s.path("scaledScore").isNull()))
                .isTrue();
        assertThat(parts("other").get(0).path("status").asString()).isEqualTo("SEEN");
        assertThat(place("other", "READING").error()).isEqualTo("PLACEMENT_TAKEN");
    }

    @Test
    void onlyReviewersChooseAndOnlyWhatFits() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        assertThat(api.send("GET", "/placement", null, null).status()).isEqualTo(401);
        assertThat(place(null, "READING").status()).isEqualTo(401);
        assertThat(choose(null, "READING", test).status()).isEqualTo(401);
        assertThat(choose("learner", "READING", test).status()).isEqualTo(403);
        assertThat(choose("reviewer", "WRITING", test).status()).isEqualTo(400);
        assertThat(place("learner", "DANCING").status()).isEqualTo(400);
        assertThat(place("learner", "SPEAKING").error()).isEqualTo("PLACEMENT_NOT_AVAILABLE");
        assertThat(choose("reviewer", "READING", unknownId()).status()).isEqualTo(404);
        String draft = id(draft(vstep(TestKind.PART, Skill.READING)));
        assertThat(choose("reviewer", "READING", draft).status()).isEqualTo(404);
        for (String wrong :
                List.of(
                        published(vstep(TestKind.SKILL, Skill.READING)),
                        published(ielts(TestKind.PART, Skill.READING)),
                        published(vstep(TestKind.PART, Skill.LISTENING))))
            assertThat(choose("reviewer", "READING", wrong).error())
                    .isEqualTo("PLACEMENT_PAPER_UNFIT");
        assertThat(choose("reviewer", "READING", test).status()).isEqualTo(200);
        assertThat(parts("learner").size()).isEqualTo(1);

        // Withdrawn: nobody can start it, and it cannot be chosen again.
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", test);
        assertThat(parts("learner").size()).isZero();
        assertThat(choose("reviewer", "READING", test).error()).isEqualTo("TEST_NOT_OPEN");
    }
}
