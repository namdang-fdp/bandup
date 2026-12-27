package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.intake.IntakeTestBase;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.UUID;

/** Idea questions sent in packages. Learners must not meet one that nobody published. */
class IdeaIntakeTest extends IntakeTestBase {
    @Autowired IntakeHandler<AddIdeaQuestionsRequest.Question> questions;

    /** Other tests share this database. */
    @AfterEach
    void clearQuestions() {
        jdbc.update("DELETE FROM vocabulary.idea_exercise");
        jdbc.update("DELETE FROM vocabulary.idea_question WHERE intake_item_id IS NOT NULL");
    }

    private static ObjectNode question(String prompt) {
        return JSON.createObjectNode()
                .put("topic", "TRAVEL")
                .put("kind", "SPEAKING_1")
                .put("promptEn", prompt)
                .put("promptVi", "Câu hỏi?");
    }

    private static ObjectNode packageOf(String ref) {
        return packageOf("IDEA_QUESTION", ref);
    }

    private static UUID uuid(JsonNode item) {
        return UUID.fromString(item.path("id").asString());
    }

    private String state(JsonNode item) {
        return questions.contents(List.of(uuid(item))).get(uuid(item)).state();
    }

    private IntakeActor admin() {
        return new IntakeActor(UUID.fromString(userId("admin")), true);
    }

    private void publish(JsonNode item) {
        var revision = questions.contents(List.of(uuid(item))).get(uuid(item)).revision();
        questions.publish(admin(), UUID.randomUUID(), uuid(item), revision);
    }

    private boolean asked(String prompt) {
        return api.send("GET", "/ideas", "learner", null)
                .data()
                .path("questions")
                .valueStream()
                .anyMatch(question -> question.path("promptEn").asString().equals(prompt));
    }

    private int answer(String questionId) {
        String body = "{\"questionId\":\"%s\",\"targetLevel\":\"B2\",\"answer\":\"I go by bus\"}";
        return api.send("POST", "/ideas", "learner", body.formatted(questionId)).status();
    }

    @Test
    void onlyABulkTokenMaySend() {
        var request = submitted(with(packageOf("a"), "one", question("New one?")));
        String ordinary = token("learner", false);
        var refused = call("POST", PACKAGES, ordinary, request.toString());
        assertThat(refused.status()).isEqualTo(403);
        assertThat(refused.error()).isEqualTo("BULK_TOKEN_REQUIRED");
        assertThat(allowed(ordinary)).isFalse();
        assertThat(allowed(bulkToken())).isTrue();
    }

    private boolean allowed(String token) {
        return call("GET", "/intake/types", token, null)
                .data()
                .valueStream()
                .filter(type -> type.path("code").asString().equals("IDEA_QUESTION"))
                .findFirst()
                .orElseThrow()
                .path("allowed")
                .asBoolean();
    }

    @Test
    void theExampleIsAccepted() {
        String token = bulkToken();
        var example = call("GET", "/intake/types/IDEA_QUESTION", token, null).data();
        var request = submitted(with(packageOf("a"), "one", example.path("example")));
        var checked = call("POST", "/intake/check", token, request.toString()).data();
        assertThat(checked.at("/items/0/accepted").asBoolean()).isTrue();
        assertThat(checked.at("/items/0/findings")).isEmpty();
    }

    @Test
    void waitsUntilAnAdministratorPublishes() {
        var request = submitted(with(packageOf("a"), "one", question("New one?")));
        var item = item(sent(bulkToken(), request), "one");
        String id = item.at("/content/contentId").asString();
        assertThat(state(item)).isEqualTo("IN_REVIEW");
        assertThat(asked("New one?")).isFalse();
        assertThat(answer(id)).isEqualTo(404);

        publish(item);
        assertThat(asked("New one?")).isTrue();
        assertThat(answer(id)).as("found, but AI is off here").isNotEqualTo(404);

        String old = unknownId();
        jdbc.update(
                """
                INSERT INTO vocabulary.idea_exercise
                  (id, user_id, question_id, target_level, language, answer_text, status, created_at)
                VALUES (?::uuid, ?::uuid, ?::uuid, 'B2', 'vi', 'Hi', 'FAILED', now())
                """,
                old,
                userId("learner"),
                id);
        questions.retract(admin(), UUID.randomUUID(), uuid(item), "Sai");
        assertThat(state(item)).isEqualTo("ARCHIVED");
        assertThat(asked("New one?")).isFalse();
        assertThat(answer(id)).isEqualTo(404);
        assertThat(api.send("GET", "/ideas/" + old, "learner", null).status())
                .as("an answer from before")
                .isEqualTo(200);
    }

    @Test
    void oneQuestionCanBeDecidedOnAlone() {
        var request = submitted(with(packageOf("a"), "one", question("New one?")));
        var item = item(sent(bulkToken(), request), "one");
        String path = "/admin/idea-questions/" + item.at("/content/contentId").asString();
        assertThat(api.send("GET", path, "admin", null).data().path("status").asString())
                .isEqualTo("IN_REVIEW");
        assertThat(api.send("POST", path + "/publish", "reviewer2", null).status()).isEqualTo(403);
        assertThat(api.send("POST", path + "/publish", "admin", null).status()).isEqualTo(200);
        assertThat(asked("New one?")).isTrue();
        assertThat(api.send("POST", path + "/archive", "admin", null).status()).isEqualTo(200);
        assertThat(asked("New one?")).isFalse();
        assertThat(api.send("POST", path + "/archive", "admin", null).status()).isEqualTo(409);
    }

    @Test
    void aReturnedQuestionStaysHidden() {
        var request = submitted(with(packageOf("a"), "one", question("New one?")));
        var item = item(sent(bulkToken(), request), "one");
        questions.giveBack(admin(), UUID.randomUUID(), uuid(item), null, "Khó hiểu");
        assertThat(state(item)).isEqualTo("DRAFT");
        assertThat(asked("New one?")).isFalse();
    }

    @Test
    void findsCopiesAndRefusesAPrivateOne() {
        String token = bulkToken();
        var request = submitted(packageOf("a"));
        with(request, "known", question("what do you use your PHONE for most often?"));
        with(request, "one", question("New one?"));
        with(request, "two", question("new ONE?"));
        var sent = sent(token, request);
        assertThat(finding(item(sent, "known"))).isEqualTo("DUPLICATE");
        assertThat(finding(item(sent, "one"))).isEmpty();
        assertThat(finding(item(sent, "two"))).isEqualTo("DUPLICATE_IN_PACKAGE");

        publish(item(sent, "one"));
        assertThat(questions.recheck(uuid(item(sent, "two"))))
                .extracting("code")
                .containsExactly("DUPLICATE");

        var hidden = item(sent(token, with(packageOf("b"), "one", question("New b?"))), "one");
        assertThat(hidden.path("state").asString()).isEqualTo("REJECTED");
        assertThat(finding(hidden)).isEqualTo("SUBMIT_REQUIRED");
    }

    @Test
    void sayingItTwiceChangesNothing() {
        String token = bulkToken();
        var sent = sent(token, submitted(with(packageOf("a"), "one", question("New one?"))));
        jdbc.update("UPDATE intake.item SET state = 'PENDING', findings = '[]'");
        packageJob.run(uuid(sent));
        done(token, sent.path("id").asString());
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM vocabulary.idea_question"
                                        + " WHERE intake_item_id IS NOT NULL",
                                Integer.class))
                .isEqualTo(1);
    }
}
