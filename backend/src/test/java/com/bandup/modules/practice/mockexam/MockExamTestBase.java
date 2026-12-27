package com.bandup.modules.practice.mockexam;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;
import com.bandup.modules.practice.speaking.SpeakingTestBase;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.PayloadApplicationEvent;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Learners in a whole test. Time passes by moving the clock of the exam back. */
abstract class MockExamTestBase extends SpeakingTestBase {
    static final String EXAMS = "/mock-exams";

    @Autowired ConfigurableApplicationContext context;

    final List<AttemptSubmittedEvent> submitted = new CopyOnWriteArrayList<>();
    private final ApplicationListener<ApplicationEvent> listener =
            event -> {
                if (event instanceof PayloadApplicationEvent<?> payload
                        && payload.getPayload() instanceof AttemptSubmittedEvent one)
                    submitted.add(one);
            };

    @BeforeEach
    void listen() {
        context.addApplicationListener(listener);
    }

    @AfterEach
    void stopListening() {
        context.removeApplicationListener(listener);
    }

    String fullTest() {
        return published(vstep(TestKind.FULL, Skill.LISTENING));
    }

    /** With a file for every recording and picture, so links can be made. */
    String fullTestWithMedia() throws IOException {
        return published(withMedia(vstep(TestKind.FULL, Skill.LISTENING)));
    }

    Reply begin(String user, String testId) {
        return api.send(
                "POST", EXAMS, user, JSON.createObjectNode().put("testId", testId).toString());
    }

    /** Starts an exam and returns its id. */
    String begun(String user, String testId) {
        var reply = begin(user, testId);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return id(reply.data());
    }

    Reply look(String user, String exam, String suffix) {
        return api.send("GET", EXAMS + "/" + exam + suffix, user, null);
    }

    JsonNode state(String exam) {
        var reply = look("learner", exam, "");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    /** "SECTION READING", or only the stage when no skill is open. */
    String place(String exam) {
        var state = state(exam);
        String skill = state.path("skill").asString(null);
        return state.path("stage").asString() + (skill == null ? "" : " " + skill);
    }

    Reply act(String user, String exam, String step) {
        return api.send("POST", EXAMS + "/" + exam + "/" + step, user, null);
    }

    Reply keep(String exam, ObjectNode... answers) {
        var request = JSON.createObjectNode();
        request.set("answers", JSON.valueToTree(List.of(answers)));
        return api.send("PUT", EXAMS + "/" + exam + "/answers", "learner", request.toString());
    }

    Reply handIn(String user, String exam, String skill, ObjectNode... answers) {
        var request = JSON.createObjectNode().put("skill", skill);
        request.set("answers", JSON.valueToTree(List.of(answers)));
        return api.send("POST", EXAMS + "/" + exam + "/finish", user, request.toString());
    }

    /** Lets this many seconds of the exam pass. */
    void pass(String exam, double seconds) {
        jdbc.update(
                "UPDATE practice.mock_exam_run SET"
                        + " section_started_at = section_started_at - make_interval(secs => ?),"
                        + " section_deadline_at = section_deadline_at - make_interval(secs => ?)"
                        + " WHERE attempt_id = ?::uuid",
                seconds,
                seconds,
                exam);
    }

    /** Hands in listening, reading and writing without an answer. */
    void through(String exam) {
        for (String skill : List.of("LISTENING", "READING", "WRITING")) {
            act("learner", exam, "continue");
            var reply = handIn("learner", exam, skill);
            assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        }
        assertThat(place(exam)).isEqualTo("SUBMITTED");
    }

    static <T> List<T> together(List<Callable<T>> calls) throws Exception {
        try (var pool = Executors.newFixedThreadPool(calls.size())) {
            List<T> results = new ArrayList<>();
            for (Future<T> result : pool.invokeAll(calls)) results.add(result.get());
            return results;
        }
    }
}
