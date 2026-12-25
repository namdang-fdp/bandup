package com.bandup.modules.content.lesson;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.lesson.job.TranscriptDraftJob;
import com.bandup.modules.content.lesson.job.TranscriptDraftTimeoutJob;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** From the button to the text, with the real job server and a stand-in for ai-service. */
@ExtendWith(OutputCaptureExtension.class)
class TranscriptDraftTest extends LessonApiTestBase {
    @Autowired TranscriptDraftJob job;
    @Autowired TranscriptDraftTimeoutJob timeout;

    private static AiServer.Reply heard(String text) {
        return AiServer.ok(Map.of("durationMs", 60120, "text", text));
    }

    private void draft(String id) {
        var reply = act(id, "transcript-draft");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(202);
        assertThat(reply.data().path("transcriptStatus").asString()).isEqualTo("DRAFTING");
    }

    private JsonNode ended(String id, String status) {
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() -> lessonOf(id).path("transcriptStatus").asString().equals(status));
        return lessonOf(id);
    }

    /** Runs the job of an earlier call once more. */
    private void rerun(String id, AiServer.Call call) {
        job.run(
                UUID.fromString(id),
                UUID.fromString(call.body().path("requestId").asString()),
                UUID.fromString(call.body().path("userId").asString()));
    }

    @Test
    void followsTheSharedContract(CapturedOutput output) throws IOException {
        var contract =
                JSON.readTree(
                        Files.readString(
                                Path.of("../ai-service/tests/contract/transcript-drafts.json")));
        List<Integer> openTransactions = new ArrayList<>();
        AI.answer =
                call -> {
                    openTransactions.add(
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state LIKE 'idle in transaction%' AND query LIKE '%content.lesson%'",
                                    Integer.class));
                    return AiServer.ok(contract.path("result"));
                };
        String id = lesson("Old text.");
        draft(id);
        var lesson = ended(id, "IDLE");
        assertThat(lesson.path("transcript").asString())
                .isEqualTo(contract.at("/result/text").asString());
        assertThat(lesson.path("status").asString()).isEqualTo("DRAFT");

        var call = AI.calls.getFirst();
        assertThat(call.path()).isEqualTo(contract.path("path").asString());
        assertThat(call.body().path("input").propertyNames())
                .containsExactlyElementsOf(contract.path("input").propertyNames());
        assertThat(call.body().path("userId").asString()).isEqualTo(userId("reviewer"));
        String link = call.body().at("/input/mediaUrl").asString();
        assertThat(link).startsWith(StorageStack.endpoint()).contains("X-Amz-Expires=600");
        assertThat(openTransactions).containsExactly(0);
        assertThat(output.getAll()).doesNotContain("Bob can't", "X-Amz-Signature");
    }

    @Test
    void nothingChangesWhileDrafting() throws Exception {
        var release = new CountDownLatch(1);
        AI.answer =
                call -> {
                    try {
                        release.await(60, TimeUnit.SECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    return heard("Heard.");
                };
        String id = lesson("Old text.");
        draft(id);
        try {
            for (var refused :
                    List.of(
                            edit(id, "Mine."),
                            act(id, "publish"),
                            act(id, "archive"),
                            act(id, "transcript-draft"))) {
                assertThat(refused.status()).isEqualTo(409);
                assertThat(refused.error()).isEqualTo("LESSON_DRAFTING");
            }
        } finally {
            release.countDown();
        }
        assertThat(ended(id, "IDLE").path("transcript").asString()).isEqualTo("Heard.");
        assertThat(AI.calls).hasSize(1);
    }

    @Test
    void aRepeatedJobKeepsWhatAPersonWrote() throws IOException {
        AI.answer = call -> heard("Heard.");
        String id = lesson("");
        draft(id);
        ended(id, "IDLE");
        edit(id, "Corrected.");
        rerun(id, AI.calls.getFirst());
        assertThat(AI.calls).hasSize(1);
        assertThat(lessonOf(id).path("transcript").asString()).isEqualTo("Corrected.");
    }

    @Test
    void aFailedDraftCanBeRepeated() throws IOException {
        String id = lesson("Mine.");
        AI.answer = call -> AiServer.error(422, "AI_FAILED");
        draft(id);
        assertThat(ended(id, "FAILED").path("transcript").asString()).isEqualTo("Mine.");
        // Nobody speaks.
        AI.answer = call -> heard("");
        draft(id);
        assertThat(ended(id, "FAILED").path("transcript").asString()).isEqualTo("Mine.");

        var tries = new AtomicInteger();
        AI.answer =
                call ->
                        tries.incrementAndGet() == 1
                                ? AiServer.error(503, "AI_UNAVAILABLE")
                                : heard("Heard.");
        draft(id);
        assertThat(ended(id, "IDLE").path("transcript").asString()).isEqualTo("Heard.");
        var requests =
                AI.calls.stream().map(call -> call.body().path("requestId").asString()).toList();
        // Every press is a new request; a retry repeats its own.
        assertThat(requests).hasSize(4);
        assertThat(requests.get(3)).isEqualTo(requests.get(2));
        assertThat(requests.stream().distinct()).hasSize(3);

        // The answer of an old press must not end a newer one.
        jdbc.update("UPDATE content.lesson SET transcript_status = 'DRAFTING', updated_at = now()");
        rerun(id, AI.calls.getFirst());
        assertThat(AI.calls).hasSize(4);
        assertThat(lessonOf(id).path("transcriptStatus").asString()).isEqualTo("DRAFTING");
    }

    @Test
    void aHangingDraftEndsAndItsLateAnswerIsIgnored() throws IOException {
        String id = lesson("Mine.");
        var answered = new CountDownLatch(1);
        AI.answer =
                call -> {
                    timeout.end();
                    assertThat(lessonOf(id).path("transcriptStatus").asString())
                            .isEqualTo("DRAFTING");
                    jdbc.update(
                            "UPDATE content.lesson SET updated_at = now() - interval '61 minutes'");
                    timeout.end();
                    answered.countDown();
                    return heard("Too late.");
                };
        draft(id);
        ended(id, "FAILED");
        await().atMost(Duration.ofSeconds(20))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.jobrunr_jobs WHERE state = 'SUCCEEDED' AND jobasjson LIKE ?",
                                        Integer.class,
                                        "%" + id + "%")
                                == 1);
        assertThat(answered.getCount()).isZero();
        assertThat(lessonOf(id).path("transcriptStatus").asString()).isEqualTo("FAILED");
        assertThat(edit(id, "Mine again.").data().path("transcriptStatus").asString())
                .isEqualTo("IDLE");
        assertThat(act(id, "publish").status()).isEqualTo(200);
    }
}
