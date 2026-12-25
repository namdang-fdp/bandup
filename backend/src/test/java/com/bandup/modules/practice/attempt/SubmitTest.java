package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.ApiClient.Reply;
import com.bandup.common.exception.ApiException;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.PayloadApplicationEvent;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Stream;

class SubmitTest extends PracticeApiTestBase {
    @Autowired ConfigurableApplicationContext context;
    @Autowired PracticeApi practice;

    /** Right answers worth {@code points} in the parts that start with {@code prefix}. */
    private List<ObjectNode> right(String test, String prefix, int points) {
        var wanted = parts(test, prefix);
        List<ObjectNode> answers = new ArrayList<>();
        int left = points;
        for (var section : content.key(UUID.fromString(test)).sections()) {
            if (!wanted.contains(section.id().toString())) continue;
            for (var group : section.groups())
                for (var question : group.questions()) {
                    if (question.points().intValue() > left) continue;
                    left -= question.points().intValue();
                    answers.add(right(question));
                }
        }
        assertThat(left).isZero();
        return answers;
    }

    private static ObjectNode right(TestKey.Question question) {
        String id = question.id().toString();
        return question.shape().equals("TEXT")
                ? types(id, question.answers().getLast())
                : picks(id, question.answers().toArray(String[]::new));
    }

    private Reply submit(String user, String attempt) {
        return post(user, attempt, "submit");
    }

    /** Starts the parts, saves the answers, submits and returns the result. */
    private JsonNode taken(String test, String prefix, List<ObjectNode> answers) {
        String attempt = id(started("learner", test, prefix));
        assertThat(save("learner", attempt, answers).status()).isEqualTo(200);
        var reply = submit("learner", attempt);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(read("learner", attempt, "/result").data()).isEqualTo(reply.data());
        return reply.data();
    }

    /** "skill raw/max scaled" of every score that is not about a single part. */
    private static List<String> skills(JsonNode result) {
        return result.path("scores")
                .valueStream()
                .filter(score -> score.path("sectionId").isNull())
                .map(score ->
                        "%s %d/%d %s"
                                .formatted(
                                        score.path("skill").asString(),
                                        score.path("rawScore").asInt(),
                                        score.path("maxScore").asInt(),
                                        score.path("scaledScore").isNull()
                                                ? "-"
                                                : score.path("scaledScore").asDouble()))
                .toList();
    }

    private static List<JsonNode> results(JsonNode result) {
        return result.path("sections")
                .valueStream()
                .flatMap(section -> section.path("groups").valueStream())
                .flatMap(group -> group.path("questions").valueStream())
                .toList();
    }

    @Test
    void gradesVstep() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        var result = taken(test, "READING", right(test, "READING", 17));
        assertThat(skills(result)).containsExactly("READING 17/40 4.5");
        assertThat(result.path("status").asString()).isEqualTo("GRADED");
        assertThat(result.path("scores").size()).isEqualTo(5);
        var part = result.at("/scores/1");
        assertThat(part.path("rawScore").asInt()).isEqualTo(7);
        assertThat(part.path("scaledScore").isNull()).isTrue();
        assertThat(part.path("sectionId").asString())
                .isEqualTo(result.at("/sections/1/sectionId").asString());
        var whole = result.at("/scores/4");
        assertThat(whole.path("scale").asString()).isEqualTo("VSTEP_10");
        assertThat(whole.path("scoringPolicy").asString()).isEqualTo("VSTEP_V1");
        assertThat(whole.path("estimate").asBoolean()).isTrue();

        var questions = results(result);
        assertThat(questions).hasSize(40);
        assertThat(questions.get(16).path("correct").asBoolean()).isTrue();
        var blank = questions.get(17);
        assertThat(blank.path("correct").asBoolean(true)).isFalse();
        assertThat(blank.path("points").asInt(-1)).isZero();
        assertThat(blank.path("answers").toString()).isEqualTo("[\"B\"]");
        assertThat(blank.path("explanationVi").asString()).isEqualTo("Vì bài nói vậy.");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.score_result WHERE level IS NOT NULL",
                                Integer.class))
                .isZero();
    }

    @Test
    void gradesIeltsWithATablePerSkill() {
        String test = published(ielts(TestKind.FULL, null));
        var answers = right(test, "LISTENING", 32);
        answers.addAll(right(test, "READING", 32));
        var sections = parts(test, "LISTENING");
        sections = new ArrayList<>(sections);
        sections.addAll(parts(test, "READING"));
        String attempt = id(start("learner", test, sections, null).data());
        assertThat(save("learner", attempt, answers).status()).isEqualTo(200);
        var result = submit("learner", attempt).data();
        assertThat(skills(result)).containsExactly("LISTENING 32/40 7.5", "READING 32/40 7.0");
        assertThat(result.at("/sections/0/transcript").asString()).isEqualTo("Hello, and welcome.");
    }

    @Test
    void reportsAnAttemptToOtherModules() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        String attempt = id(started("learner", test, "READING"));
        save("learner", attempt, right(test, "READING", 21));
        var open = practice.attempt(UUID.fromString(attempt));
        assertThat(open.submittedAt()).isNull();
        assertThat(open.scores()).isEmpty();
        assertThat(marked(open).filter(AttemptReport.Question::answered)).hasSize(21);
        assertThat(marked(open)).allMatch(question -> question.correct() == null);

        submit("learner", attempt);
        var report = practice.attempt(UUID.fromString(attempt));
        assertThat(report.userId()).hasToString(userId("learner"));
        assertThat(report.testId()).hasToString(test);
        assertThat(report.submittedAt()).isAfterOrEqualTo(report.startedAt());
        assertThat(report.sections().stream().map(AttemptReport.Section::id))
                .map(UUID::toString)
                .containsExactlyElementsOf(parts(test, "READING"));
        assertThat(marked(report).filter(AttemptReport.Question::correct)).hasSize(21);
        assertThat(report.scores())
                .singleElement()
                .satisfies(score -> {
                    assertThat(score.skill()).isEqualTo("READING");
                    assertThat(score.rawScore()).isEqualByComparingTo("21");
                    assertThat(score.scaledScore()).isNotNull();
                });
        assertThatThrownBy(() -> practice.attempt(UUID.randomUUID()))
                .isInstanceOf(ApiException.class);
    }

    private static Stream<AttemptReport.Question> marked(AttemptReport report) {
        return report.sections().stream().flatMap(section -> section.questions().stream());
    }

    @Test
    void halfOfASeveralChoiceQuestionIsNotCorrect() {
        String test = published(ielts(TestKind.FULL, null));
        String many = parts(test, "LISTENING_PART_3").getFirst();
        var attempt = start("learner", test, List.of(many), null).data();
        String question = questions(attempt).getFirst();
        save("learner", id(attempt), List.of(picks(question, "A", "B")));
        var graded = results(submit("learner", id(attempt)).data()).getFirst();
        assertThat(graded.path("points").asInt()).isEqualTo(1);
        assertThat(graded.path("maxPoints").asInt()).isEqualTo(2);
        assertThat(graded.path("correct").asBoolean(true)).isFalse();
    }

    @Test
    void partPracticeHasRawScoreOnly() {
        String part = published(vstep(TestKind.PART, Skill.READING));
        assertThat(skills(taken(part, "READING", right(part, "READING", 4))))
                .containsExactly("READING 4/10 -");
        String skill = published(vstep(TestKind.SKILL, Skill.READING));
        String one = "READING_PASSAGE_2";
        assertThat(skills(taken(skill, one, right(skill, one, 10))))
                .containsExactly("READING 10/10 -");
    }

    private static <T> List<T> together(List<Callable<T>> calls) throws Exception {
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            List<T> results = new ArrayList<>();
            for (Future<T> result : pool.invokeAll(calls)) results.add(result.get());
            return results;
        }
    }

    @Test
    void submittingAgainChangesNothing() throws Exception {
        List<AttemptSubmittedEvent> events = Collections.synchronizedList(new ArrayList<>());
        ApplicationListener<ApplicationEvent> listener =
                event -> {
                    if (event instanceof PayloadApplicationEvent<?> payload
                            && payload.getPayload() instanceof AttemptSubmittedEvent submitted)
                        events.add(submitted);
                };
        context.addApplicationListener(listener);
        try {
            String test = published(vstep(TestKind.SKILL, Skill.READING));
            String attempt = id(started("learner", test, "READING"));
            save("learner", attempt, right(test, "READING", 21));
            var replies =
                    together(
                            Collections.nCopies(
                                    8, (Callable<Reply>) () -> submit("learner", attempt)));
            assertThat(replies).allMatch(reply -> reply.status() == 200);
            assertThat(replies).containsOnly(submit("learner", attempt));
            assertThat(rows("score_result")).isEqualTo(5);
            assertThat(events).hasSize(1);
            var event = events.getFirst();
            assertThat(event.attemptId()).hasToString(attempt);
            assertThat(event.userId()).hasToString(userId("learner"));
            assertThat(event.examCode()).isEqualTo("VSTEP");
            assertThat(event.mode()).isEqualTo("PRACTICE");
            assertThat(event.submittedAt())
                    .hasToString(replies.getFirst().data().path("submittedAt").asString());
        } finally {
            context.removeApplicationListener(listener);
        }
    }

    @Test
    void saveAndSubmitDoNotMix() throws Exception {
        String test = published(vstep(TestKind.PART, Skill.READING));
        List<String> saves = new ArrayList<>();
        for (int round = 0; round < 20; round++) {
            String user = "racer" + round;
            var attempt = started(user, test, "READING");
            var answers = questions(attempt).stream().map(q -> picks(q, "B")).toList();
            var replies =
                    together(
                            List.<Callable<Reply>>of(
                                    () -> save(user, id(attempt), answers),
                                    () -> submit(user, id(attempt))));
            var saved = replies.getFirst();
            saves.add(saved.status() == 200 ? "SAVED" : saved.error());
            assertThat(replies.getLast().status()).isEqualTo(200);
            assertThat(replies.getLast().data().at("/scores/1/rawScore").asInt())
                    .isEqualTo(saved.status() == 200 ? 10 : 0);
        }
        assertThat(saves).allMatch(s -> s.equals("SAVED") || s.equals("ATTEMPT_CLOSED"));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.answer"
                                        + " WHERE is_correct IS DISTINCT FROM (response IS NOT NULL)",
                                Integer.class))
                .isZero();
    }

    /** Publishes a new version whose first question has another answer. */
    private void replace(String test) {
        String copy =
                id(api.send("POST", TESTS + "/" + test + "/revisions", "reviewer", null).data());
        var request = vstep(TestKind.PART, Skill.READING);
        ((ObjectNode) request.at("/sections/0/groups/0/questions/0")).putArray("answers").add("C");
        assertThat(put(copy, request).status()).isEqualTo(200);
        var submitted = api.send("POST", TESTS + "/" + copy + "/submit", "reviewer", null);
        assertThat(submitted.status()).as(submitted.body().toString()).isEqualTo(200);
        var reply =
                api.send(
                        "POST",
                        ADMIN_TESTS + "/" + copy + "/publish",
                        "reviewer2",
                        "{\"submissionId\":\"" + id(submitted.data()) + "\"}");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
    }

    @Test
    void keepsTheVersionTaken() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        var answers = right(test, "READING", 10);
        String done = id(started("learner", test, "READING"));
        save("learner", done, answers);
        var before = submit("learner", done).data();
        String busy = id(started("learner", test, "READING"));
        save("learner", busy, answers);

        replace(test);

        assertThat(start("learner", test, parts(test, "READING"), null).error())
                .isEqualTo("TEST_NOT_OPEN");
        assertThat(read("learner", done, "/result").data()).isEqualTo(before);
        assertThat(submit("learner", done).data()).isEqualTo(before);
        var after = submit("learner", busy).data();
        assertThat(skills(after)).containsExactly("READING 10/10 -");
        assertThat(results(after).getFirst().path("answers").toString()).isEqualTo("[\"B\"]");
    }

    private int jobs() {
        return jdbc.queryForObject(
                "SELECT count(*) FROM platform.jobrunr_jobs"
                        + " WHERE jobsignature NOT LIKE '%PublicationResubmitJob%'",
                Integer.class);
    }

    @Test
    void writingWaitsWithoutAi() {
        String test = published(vstep(TestKind.FULL, null));
        var sections = new ArrayList<>(parts(test, "READING"));
        sections.addAll(parts(test, "WRITING"));
        var attempt = start("learner", test, sections, null).data();
        String letter = questions(attempt).get(40);
        assertThat(
                        save("learner", id(attempt), List.of(types(letter, "Dear Lan,\n\nHello.")))
                                .status())
                .isEqualTo(200);
        int before = jobs();
        var result = submit("learner", id(attempt)).data();
        assertThat(result.path("status").asString()).isEqualTo("SUBMITTED");
        assertThat(result.path("ungradedSkills").toString()).isEqualTo("[\"WRITING\"]");
        assertThat(skills(result)).containsExactly("READING 0/40 0.0");
        var written = results(result).get(40);
        assertThat(written.path("text").asString()).isEqualTo("Dear Lan,\n\nHello.");
        assertThat(written.path("correct").isNull()).isTrue();
        assertThat(written.path("points").isNull()).isTrue();
        assertThat(rows("ai_grading")).isZero();
        assertThat(jobs()).isEqualTo(before);
        assertThat(submit("learner", id(attempt)).data()).isEqualTo(result);
    }

    @Test
    void lateSubmitCountsSavedAnswers() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        String attempt = id(start("learner", test, parts(test, "READING"), 60).data());
        save("learner", attempt, right(test, "READING", 3));
        rewind(attempt, 7200);
        String deadline = read("learner", attempt, "").data().path("deadlineAt").asString();
        var result = submit("learner", attempt).data();
        assertThat(skills(result)).containsExactly("READING 3/10 -");
        assertThat(result.path("submittedAt").asString()).isEqualTo(deadline);
    }

    @Test
    void resultNeedsASubmission() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        String attempt = id(started("learner", test, "READING"));
        assertThat(read("learner", attempt, "/result").error()).isEqualTo("ATTEMPT_NOT_SUBMITTED");
        grant("boss", "ADMIN");
        for (String user : List.of("stranger", "reviewer", "boss")) {
            assertThat(submit(user, attempt)).isEqualTo(submit(user, unknownId()));
            assertThat(submit(user, attempt).status()).isEqualTo(404);
            assertThat(read(user, attempt, "/result"))
                    .isEqualTo(read(user, unknownId(), "/result"));
            assertThat(read(user, attempt, "/result").status()).isEqualTo(404);
        }
        assertThat(submit(null, attempt).status()).isEqualTo(401);

        String left = id(started("learner", test, "READING"));
        post("learner", left, "abandon");
        assertThat(read("learner", left, "/result").error()).isEqualTo("ATTEMPT_NOT_SUBMITTED");
        assertThat(submit("learner", left).error()).isEqualTo("ATTEMPT_CLOSED");

        submit("learner", attempt);
        assertThat(save("learner", attempt, right(test, "READING", 1)).error())
                .isEqualTo("ATTEMPT_CLOSED");
        assertThat(post("learner", attempt, "abandon").error()).isEqualTo("ATTEMPT_CLOSED");
    }
}
