package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.stream.IntStream;

class AttemptTest extends PracticeApiTestBase {
    @Test
    void startsWithTheChosenSections() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        var parts = parts(test, "READING");
        var reply = start("learner", test, List.of(parts.get(2), parts.get(0)), null);
        assertThat(reply.status()).isEqualTo(201);
        var attempt = reply.data();
        assertThat(attempt.path("status").asString()).isEqualTo("IN_PROGRESS");
        assertThat(attempt.path("mode").asString()).isEqualTo("PRACTICE");
        assertThat(attempt.path("examCode").asString()).isEqualTo("VSTEP");
        assertThat(attempt.path("deadlineAt").isNull()).isTrue();
        assertThat(
                        attempt.path("sections")
                                .valueStream()
                                .map(section -> section.path("sectionId").asString()))
                .containsExactly(parts.get(0), parts.get(2));
        assertThat(questions(attempt)).hasSize(20).doesNotHaveDuplicates();
        assertThat(rows("answer")).isEqualTo(20);
        assertThat(attempt.toString()).contains("\"choices\":[],\"text\":null");
        assertThat(read("learner", id(attempt), "").data()).isEqualTo(attempt);

        var paper = read("learner", id(attempt), "/paper").data().path("paper");
        assertThat(
                        paper.path("sections")
                                .valueStream()
                                .map(section -> section.path("id").asString()))
                .containsExactly(parts.get(0), parts.get(2));
        assertThat(
                        paper.path("sections")
                                .valueStream()
                                .flatMap(section -> section.path("groups").valueStream())
                                .flatMap(group -> group.path("questions").valueStream())
                                .map(question -> question.path("id").asString()))
                .containsExactlyElementsOf(questions(attempt));

        var timed = start("learner", test, List.of(parts.get(0)), 600).data();
        assertThat(
                        Duration.between(
                                Instant.parse(timed.path("startedAt").asString()),
                                Instant.parse(timed.path("deadlineAt").asString())))
                .isEqualTo(Duration.ofMinutes(10));
    }

    private void refused(String test, List<String> sections, int status, String code) {
        var reply = start("learner", test, sections, null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(status);
        assertThat(reply.error()).isEqualTo(code);
    }

    @Test
    void refusesWhatCannotStart() {
        String full = published(vstep(TestKind.FULL, null));
        String other = published(vstep(TestKind.PART, Skill.READING));
        String reading = parts(full, "READING_PASSAGE_1").getFirst();
        for (String status : List.of("DRAFT", "IN_REVIEW"))
            refused(
                    stored(vstep(TestKind.PART, Skill.READING), status),
                    List.of(unknownId()),
                    404,
                    "NOT_FOUND");
        refused(unknownId(), List.of(reading), 404, "NOT_FOUND");
        String archived = stored(vstep(TestKind.PART, Skill.READING), "ARCHIVED");
        refused(archived, parts(archived, "READING"), 409, "TEST_NOT_OPEN");
        refused(
                full,
                List.of(reading, parts(full, "SPEAKING_PART_1").getFirst()),
                409,
                "SPEAKING_NOT_AVAILABLE");
        refused(full, List.of(reading, parts(other, "R").getFirst()), 400, "INVALID_REQUEST");
        refused(full, List.of(reading, reading), 400, "INVALID_REQUEST");
        refused(full, List.of(), 400, "INVALID_REQUEST");
        for (int seconds : List.of(59, 86_401))
            assertThat(start("learner", full, List.of(reading), seconds).status()).isEqualTo(400);
        assertThat(rows("attempt")).isZero();
        assertThat(rows("answer")).isZero();
    }

    @Test
    void savesAndResumes() {
        String test = published(ielts(TestKind.FULL, null));
        var attempt = started("learner", test, "LISTENING");
        String id = id(attempt);
        var all = questions(attempt);
        var first =
                save(
                        "learner",
                        id,
                        List.of(
                                types(all.get(0), "colour"),
                                picks(all.get(15), "B").put("markedForReview", true),
                                picks(all.get(20), "A", "C")));
        assertThat(first.status()).as(first.body().toString()).isEqualTo(200);
        assertThat(save("learner", id, List.of(types(all.get(1), "red"))).status()).isEqualTo(200);

        var saved = read("learner", id, "").data();
        assertThat(answer(saved, all.get(0)).path("text").asString()).isEqualTo("colour");
        assertThat(answer(saved, all.get(1)).path("text").asString()).isEqualTo("red");
        assertThat(answer(saved, all.get(15)).path("markedForReview").asBoolean()).isTrue();
        assertThat(answer(saved, all.get(20)).path("choices").toString())
                .isEqualTo("[\"A\",\"C\"]");
        assertThat(saved.findValuesAsString("answeredAt")).filteredOn(v -> !v.isEmpty()).hasSize(4);

        assertThat(save("learner", id, List.of(types(all.get(0), " "))).status()).isEqualTo(200);
        var cleared = answer(read("learner", id, "").data(), all.get(0));
        assertThat(cleared.path("text").isNull()).isTrue();
        assertThat(cleared.path("answeredAt").isNull()).isTrue();
    }

    @Test
    void savesAllOrNothing() {
        String test = published(vstep(TestKind.SKILL, Skill.READING));
        var mine = started("learner", test, "READING_PASSAGE_1");
        var elsewhere = started("learner", test, "READING_PASSAGE_2");
        String own = questions(mine).getFirst();
        for (var bad :
                List.of(
                        picks(questions(elsewhere).getFirst(), "A"),
                        picks(unknownId(), "A"),
                        types(own, "x".repeat(20_001)),
                        types(own, "nul \u0000")))
            assertThat(save("learner", id(mine), List.of(picks(own, "B"), bad)).status())
                    .isEqualTo(400);
        assertThat(save("learner", id(mine), List.of()).status()).isEqualTo(400);
        assertThat(read("learner", id(mine), "").data()).isEqualTo(mine);
    }

    private static JsonNode answer(JsonNode attempt, String question) {
        return attempt.path("sections")
                .valueStream()
                .flatMap(section -> section.path("answers").valueStream())
                .filter(answer -> answer.path("questionId").asString().equals(question))
                .findFirst()
                .orElseThrow();
    }

    /** Puts a marker into everything a learner may see only after submitting. */
    private static ObjectNode secretive(ObjectNode request) {
        for (var section : request.path("sections")) {
            ((ObjectNode) section)
                    .withObjectProperty("content")
                    .put("transcript", "SECRET-section");
            for (var group : section.path("groups")) {
                ((ObjectNode) group.path("content")).put("transcript", "SECRET-group");
                for (var question : group.path("questions")) {
                    ((ObjectNode) question).putArray("answers").add("SECRET-answer");
                    ((ObjectNode) question)
                            .putObject("explanation")
                            .put("vi", "SECRET-vi")
                            .put("en", "SECRET-en");
                }
            }
        }
        return request;
    }

    @Test
    void hidesAnswersUntilSubmitted() {
        String test = published(secretive(ielts(TestKind.FULL, null)));
        var attempt = started("learner", test, "LISTENING");
        String id = id(attempt);
        var saved = save("learner", id, List.of(types(questions(attempt).getFirst(), "guess")));
        assertThat(saved.status()).isEqualTo(200);
        for (var seen :
                List.of(
                        attempt,
                        saved.body(),
                        read("learner", id, "").body(),
                        read("learner", id, "/paper").body())) {
            assertThat(seen.toString()).doesNotContain("SECRET-");
            for (String field :
                    List.of(
                            "correct",
                            "points_awarded",
                            "pointsAwarded",
                            "transcript",
                            "answerKey")) assertThat(seen.findValue(field)).as(field).isNull();
        }
    }

    @Test
    void strangersSeeNothing() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        var attempt = started("learner", test, "READING");
        String id = id(attempt);
        grant("boss", "ADMIN");
        String body = "{\"answers\":[" + picks(questions(attempt).getFirst(), "A") + "]}";
        for (var route :
                List.of(
                        List.of("GET", ""),
                        List.of("GET", "/paper"),
                        List.of("PUT", "/answers"),
                        List.of("POST", "/abandon"))) {
            String method = route.get(0);
            String json = method.equals("PUT") ? body : null;
            var unknown =
                    api.send(method, ATTEMPTS + "/" + unknownId() + route.get(1), "stranger", json);
            assertThat(unknown.status()).isEqualTo(404);
            for (String user : List.of("stranger", "reviewer", "boss"))
                assertThat(api.send(method, ATTEMPTS + "/" + id + route.get(1), user, json))
                        .as(user + route)
                        .isEqualTo(unknown);
            assertThat(api.send(method, ATTEMPTS + "/" + id + route.get(1), null, json).status())
                    .isEqualTo(401);
        }
        assertThat(start(null, test, parts(test, "READING"), null).status()).isEqualTo(401);
        assertThat(read("learner", id, "").data()).isEqualTo(attempt);
    }

    @Test
    void serverKeepsTheClock() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        var attempt = start("learner", test, parts(test, "READING"), 60).data();
        String id = id(attempt);
        String question = questions(attempt).getFirst();
        rewind(id, 60 + 20);
        assertThat(save("learner", id, List.of(picks(question, "A"))).status()).isEqualTo(200);
        rewind(id, 20);
        assertThat(save("learner", id, List.of(picks(question, "B"))).error())
                .isEqualTo("ATTEMPT_EXPIRED");
        assertThat(answer(read("learner", id, "").data(), question).path("choices").toString())
                .isEqualTo("[\"A\"]");
    }

    @Test
    void abandonedIsClosed() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        var attempt = started("learner", test, "READING");
        String id = id(attempt);
        assertThat(post("learner", id, "abandon").status()).isEqualTo(200);
        assertThat(read("learner", id, "").data().path("status").asString()).isEqualTo("ABANDONED");
        assertThat(save("learner", id, List.of(picks(questions(attempt).getFirst(), "A"))).error())
                .isEqualTo("ATTEMPT_CLOSED");
        assertThat(post("learner", id, "abandon").error()).isEqualTo("ATTEMPT_CLOSED");
    }

    @Test
    void limitsStarts() {
        String test = published(vstep(TestKind.PART, Skill.WRITING));
        var parts = parts(test, "WRITING");
        // Tokens return while the test runs, so a few extra starts may still pass.
        var statuses =
                IntStream.range(0, 30)
                        .mapToObj(i -> start("eager", test, parts, null).status())
                        .toList();
        assertThat(statuses.subList(0, 20)).containsOnly(201);
        assertThat(statuses).contains(429);
        assertThat(start("calm", test, parts, null).status()).isEqualTo(201);
    }

    @Test
    void archivedAttemptGoesOn() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        var attempt = started("learner", test, "READING");
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", test);
        assertThat(read("learner", id(attempt), "/paper").status()).isEqualTo(200);
        assertThat(
                        save(
                                        "learner",
                                        id(attempt),
                                        List.of(picks(questions(attempt).getFirst(), "A")))
                                .status())
                .isEqualTo(200);
    }
}
