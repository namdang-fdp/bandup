package com.bandup.modules.practice.listening;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.ai.AiServer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.locks.LockSupport;

/** Repeating a sentence. Every test has its own learners: the limit outlives a test. */
@ExtendWith(OutputCaptureExtension.class)
class ShadowingTest extends ListeningTestBase {
    private static final byte[] WAV = Recordings.wav(1);

    private Reply speak(String user, String clip) {
        return speak(user, clip, 0, WAV);
    }

    private static AiServer.Reply answer(String field) {
        try {
            return AiServer.ok(contract("speech-assessments").path(field));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** One held during the call is there every time; those of other requests come and go. */
    private int heldTransactions() {
        int fewest = Integer.MAX_VALUE;
        for (int i = 0; i < 10; i++) {
            fewest =
                    Math.min(
                            fewest,
                            jdbc.queryForObject(
                                    "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state LIKE 'idle in transaction%'",
                                    Integer.class));
            LockSupport.parkNanos(Duration.ofMillis(25).toNanos());
        }
        return fewest;
    }

    @Test
    void scoresARecordingWithoutKeepingIt(CapturedOutput output) throws IOException {
        String clip = clip(TRANSCRIPT);
        List<Integer> held = new ArrayList<>();
        AI.answer =
                call -> {
                    held.add(heldTransactions());
                    return answer("result");
                };
        var reply = speak("speaker", clip);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        assertThat(held).containsExactly(0);

        var agreed = contract("speech-assessments");
        var expected = ((ObjectNode) agreed.path("result")).deepCopy();
        expected.put("bestScore", 71);
        // "coast." is the sixth word of the sentence, but the seventh that was said.
        expected.putObject("soundToFix").put("wordIndex", 5).put("phonemeIndex", 0);
        assertThat(reply.data()).isEqualTo(expected);

        var call = AI.calls.getFirst();
        assertThat(call.path()).isEqualTo(agreed.path("path").asString());
        assertThat(call.body().path("userId").asString()).isEqualTo(userId("speaker"));
        assertThat(call.body().at("/input/sentence")).isEqualTo(agreed.at("/input/sentence"));
        assertThat(call.body().at("/input/accounts")).isEqualTo(agreed.at("/input/accounts"));
        assertThat(call.body().path("input").size()).isEqualTo(3);
        String sound = Base64.getEncoder().encodeToString(WAV);
        assertThat(call.body().at("/input/audio").asString()).isEqualTo(sound);

        var worse = ((ObjectNode) agreed.path("result")).deepCopy().put("score", 30);
        AI.answer = again -> AiServer.ok(worse);
        assertThat(speak("speaker", clip).data().path("bestScore").asInt()).isEqualTo(71);
        assertThat(AI.calls.stream().map(c -> c.body().path("requestId").asString()).distinct())
                .hasSize(2);
        var shown = detail("speaker", clip);
        assertThat(shown.at("/clip/shadowingDone").asInt()).isEqualTo(1);
        assertThat(shown.at("/clip/dictationDone").asInt(-1)).isZero();
        assertThat(shown.at("/sentences/0/shadowing/lastScore").asInt()).isEqualTo(30);
        assertThat(shown.at("/sentences/0/shadowing/tries").asInt()).isEqualTo(2);
        assertThat(shown.at("/sentences/0/text").asString()).startsWith("Bob");

        String stored =
                jdbc.queryForObject(
                        "SELECT row_to_json(p)::text FROM practice.sentence_practice p",
                        String.class);
        assertThat(stored).contains("phonemes").doesNotContain(sound.substring(0, 40));
        assertThat(
                        jdbc.queryForList(
                                "SELECT row_to_json(t)::text FROM practice.sentence_try t ORDER BY id",
                                String.class))
                .hasSize(2)
                .allMatch(one -> one.contains("phonemes"))
                .noneMatch(one -> one.contains(sound.substring(0, 40)));
        assertThat(output.getAll()).doesNotContain(sound.substring(0, 40));
    }

    @Test
    void silenceIsNotATry() throws IOException {
        String clip = clip(TRANSCRIPT);
        AI.answer = call -> answer("silence");
        var reply = speak("silent", clip);
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.data().path("heard").asBoolean(true)).isFalse();
        assertThat(reply.data().path("score").isNull()).isTrue();
        assertThat(reply.data().path("words").size()).isZero();
        assertThat(rows("sentence_practice") + rows("sentence_try")).isZero();
    }

    @Test
    void refusesBadRecordingsBeforeAiSeesThem() throws IOException {
        String clip = clip(TRANSCRIPT);
        for (byte[] bad :
                List.of(
                        new byte[0],
                        "not a recording".getBytes(),
                        Recordings.wav(21),
                        new byte[1_000_000]))
            assertThat(speak("noisy", clip, 0, bad).status()).as("%s", bad.length).isEqualTo(400);
        assertThat(speak("noisy", clip, 2, WAV).status()).isEqualTo(404);
        assertThat(speak("noisy", unknownId(), 0, WAV).status()).isEqualTo(404);
        assertThat(speak(null, clip, 0, WAV).status()).isEqualTo(401);
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void aBusyServiceCostsNoTurn() throws IOException {
        String clip = clip(TRANSCRIPT);
        AI.answer = call -> AiServer.error(503, "SPEECH_BUSY");
        for (int i = 0; i < 25; i++)
            assertThat(speak("patient", clip).error()).isEqualTo("SPEECH_BUSY");
        assertThat(rows("sentence_practice")).isZero();

        AI.answer = call -> answer("silence");
        int allowed = 0;
        Reply last = speak("patient", clip);
        // A token comes back every three seconds, so a slow run may get a few more than 20.
        while (last.status() == 200 && ++allowed < 60) last = speak("patient", clip);
        assertThat(allowed).isBetween(20, 59);
        assertThat(last.status()).isEqualTo(429);
        assertThat(last.body().at("/error/details/retryAfterSeconds").asInt()).isPositive();
        assertThat(speak("another", clip).status()).isEqualTo(200);
    }

    @Test
    void theAccountsFollowTheLimitsAndWithoutAnyScoringIsOff() throws IOException {
        String clip = clip(TRANSCRIPT);
        AI.answer = call -> answer("silence");
        limit("SPEECH_PAID_SHADOWING_USD", 0);
        assertThat(speak("thrifty", clip).status()).isEqualTo(200);
        assertThat(AI.calls.getFirst().body().at("/input/accounts").toString())
                .isEqualTo("[\"FREE\"]");
        assertThat(detail("thrifty", clip).path("speechScoring").asBoolean()).isTrue();

        noSpeechLeft();
        assertThat(speak("thrifty", clip).error()).isEqualTo("SPEECH_OFF");
        assertThat(detail("thrifty", clip).path("speechScoring").asBoolean(true)).isFalse();
        assertThat(AI.calls).hasSize(1);
    }

    @Test
    void anAnswerThatMakesNoSenseIsNotStored() throws IOException {
        String clip = clip(TRANSCRIPT);
        JsonNode good = contract("speech-assessments").path("result");
        for (String broken :
                List.of(
                        "{\"score\":null}",
                        "{\"score\":101}",
                        "{\"words\":null}",
                        "{\"words\":[{\"index\":6,\"text\":\"x\",\"status\":\"CORRECT\",\"phonemes\":[]}]}",
                        "{\"words\":[{\"index\":0,\"text\":\"x\",\"status\":\"NEW\",\"phonemes\":[]}]}")) {
            var answer = ((ObjectNode) good).deepCopy();
            answer.setAll((ObjectNode) JSON.readTree(broken));
            AI.answer = call -> AiServer.ok(answer);
            assertThat(speak("puzzled", clip).error()).as(broken).isEqualTo("SPEECH_BUSY");
        }
        AI.answer = call -> AiServer.error(422, "AI_FAILED");
        assertThat(speak("puzzled", clip).error()).isEqualTo("SPEECH_BUSY");
        assertThat(rows("sentence_practice")).isZero();
    }

    @Test
    void aSentenceReplacedMeanwhileGetsNoResult() throws IOException {
        String clip = clip(TRANSCRIPT);
        AI.answer =
                call -> {
                    jdbc.update("UPDATE practice.clip SET preparation_id = gen_random_uuid()");
                    return answer("result");
                };
        assertThat(speak("unlucky", clip).status()).isEqualTo(404);
        assertThat(rows("sentence_practice")).isZero();
    }
}
