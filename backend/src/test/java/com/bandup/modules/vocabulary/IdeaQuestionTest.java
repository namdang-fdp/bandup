package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class IdeaQuestionTest extends DeckApiTestBase {
    private static final String QUESTIONS = "/ideas/questions";
    private static final String SEEDED = "00000000-0000-7000-8000-000000000701";

    /** Other tests share this database. */
    @AfterEach
    void clearQuestions() {
        jdbc.update("DELETE FROM vocabulary.idea_exercise");
        jdbc.update("DELETE FROM vocabulary.idea_question WHERE prompt_en LIKE 'New %'");
    }

    private static ObjectNode questions(String... prompts) {
        var body = JSON.createObjectNode();
        var list = body.putArray("questions");
        for (String prompt : prompts)
            list.addObject()
                    .put("topic", "TRAVEL")
                    .put("kind", "SPEAKING_1")
                    .put("promptEn", prompt)
                    .put("promptVi", "Câu hỏi?");
        return body;
    }

    private Reply add(String user, JsonNode body) {
        return call("POST", user, QUESTIONS, body);
    }

    private List<String> asked() {
        return call("GET", "learner", "/ideas", null)
                .data()
                .path("questions")
                .valueStream()
                .map(question -> question.path("promptEn").asString())
                .toList();
    }

    private static List<String> prompts(Reply reply) {
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return reply.data().valueStream().map(q -> q.path("promptEn").asString()).toList();
    }

    @Test
    void addsQuestionsAfterTheOthersAndSkipsThoseThatAreThere() {
        int before = asked().size();
        assertThat(prompts(add("boss", questions("New one?", "New two?"))))
                .containsExactly("New one?", "New two?");
        assertThat(prompts(add("boss", questions(" new TWO? ", "New three?", "New three?"))))
                .containsExactly("New three?");
        assertThat(asked().subList(before, before + 3))
                .containsExactly("New one?", "New two?", "New three?");
        assertThat(asked()).hasSize(before + 3);
    }

    @Test
    void takesTurnsWhenSeveralPeopleAdd() throws Exception {
        int before = asked().size();
        Callable<Reply> same = () -> add("boss", questions("New a?", "New b?"));
        try (var threads = Executors.newFixedThreadPool(6)) {
            for (var reply : threads.invokeAll(Collections.nCopies(6, same)))
                assertThat(reply.get().status()).isEqualTo(201);
        }
        assertThat(asked()).hasSize(before + 2);
    }

    @Test
    void savesNothingWhenOneQuestionIsWrong() {
        int before = asked().size();
        var body = questions("New good?", "New bad?");
        ((ObjectNode) body.at("/questions/1")).put("topic", "SPORT");
        assertThat(add("boss", body).status()).isEqualTo(400);
        ((ObjectNode) body.at("/questions/1")).put("topic", "HEALTH").put("promptVi", " ");
        assertThat(add("boss", body).status()).isEqualTo(400);
        assertThat(add("boss", questions()).status()).isEqualTo(400);
        assertThat(asked()).hasSize(before);
    }

    @Test
    void onlyAdministratorsAddAndDelete() {
        for (String user : List.of("learner", "reviewer")) {
            assertThat(add(user, questions("New one?")).status()).isEqualTo(403);
            assertThat(call("DELETE", user, QUESTIONS + "/" + SEEDED, null).status())
                    .isEqualTo(403);
            assertThat(call("GET", user, "/admin/idea-questions/" + SEEDED, null).status())
                    .isEqualTo(403);
        }
    }

    @Test
    void deletesAQuestionUntilSomebodyAnswersIt() {
        String question = id(add("boss", questions("New one?")).data().get(0));
        String path = QUESTIONS + "/" + question;
        jdbc.update(
                """
                INSERT INTO vocabulary.idea_exercise
                  (id, user_id, question_id, target_level, language, answer_text, status, created_at)
                VALUES (gen_random_uuid(), gen_random_uuid(), ?::uuid, 'B2', 'vi', 'Hi', 'FAILED', now())
                """,
                question);
        var refused = call("DELETE", "boss", path, null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.body().toString()).contains("IDEA_QUESTION_ANSWERED");
        assertThat(asked()).contains("New one?");

        jdbc.update("DELETE FROM vocabulary.idea_exercise");
        assertThat(call("DELETE", "boss", path, null).status()).isEqualTo(200);
        assertThat(asked()).doesNotContain("New one?");
        assertThat(call("DELETE", "boss", path, null).status()).isEqualTo(404);
    }
}
