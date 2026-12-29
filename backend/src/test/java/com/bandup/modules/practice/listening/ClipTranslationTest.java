package com.bandup.modules.practice.listening;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.ai.AiServer.Call;
import com.bandup.infrastructure.ai.AiServer.Reply;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.modules.practice.listening.job.ClipPreparationJob;
import com.bandup.modules.practice.listening.job.ClipReconcileJob;
import com.bandup.modules.practice.listening.job.ClipTranslationJob;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.function.Function;

/** Every sentence of an open clip gets its translation, and no sentence is paid for forever. */
@ExtendWith(OutputCaptureExtension.class)
class ClipTranslationTest extends ListeningTestBase {
    private static final String TRANSLATIONS = "/internal/v1/clip-translations";
    private static final String PREPARATIONS = "/internal/v1/clip-preparations";

    /** Each is too long to share a request with the next one. */
    private static final List<String> LONG =
            List.of(sentence("Alpha"), sentence("Bravo"), sentence("Coast"));

    @Autowired ClipReconcileJob reconcile;
    @Autowired ClipPreparationJob preparation;
    @Autowired ClipTranslationJob translation;

    private static String sentence(String first) {
        return first + " word".repeat(350) + ".";
    }

    /** A clip that has its times, but no translation. */
    private String ready(String transcript) throws IOException {
        String clip = clip(transcript);
        jdbc.update("UPDATE practice.clip SET timing = 'READY' WHERE id = ?::uuid", clip);
        return clip;
    }

    private void translate(String clip) {
        translation.run(UUID.fromString(clip), preparation(clip), tries(clip));
    }

    private int tries(String clip) {
        return jdbc.queryForObject(
                "SELECT translation_tries FROM practice.clip WHERE id = ?::uuid",
                Integer.class,
                clip);
    }

    private String timing(String clip) {
        return jdbc.queryForObject(
                "SELECT timing FROM practice.clip WHERE id = ?::uuid", String.class, clip);
    }

    private List<String> translations(String clip) {
        return jdbc.queryForList(
                "SELECT translation FROM practice.clip_sentence WHERE clip_id = ?::uuid ORDER BY sentence_index",
                String.class,
                clip);
    }

    private static List<String> sent(Call call) {
        return call.body().at("/input/sentences").valueStream().map(JsonNode::asString).toList();
    }

    private static String requestId(Call call) {
        return call.body().path("requestId").asString();
    }

    /** "Bob can't go." becomes "vi Bob". */
    private static Reply translated(Call call) {
        return AiServer.ok(
                Map.of(
                        "translations",
                        sent(call).stream().map(text -> "vi " + text.split(" ")[0]).toList()));
    }

    /** Answers by the first word of a request. */
    private static Function<Call, Reply> except(Map<String, Reply> troubles) {
        return call -> {
            var trouble = troubles.get(sent(call).getFirst().split(" ")[0]);
            return trouble == null ? translated(call) : trouble;
        };
    }

    private static final Reply DOWN = AiServer.error(503, "AI_UNAVAILABLE");
    private static final Reply REFUSED = AiServer.error(422, "AI_FAILED");

    private static JsonNode agreed(String name, String key) {
        try {
            return contract(name).path(key);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private void waitFor(Callable<Boolean> done) {
        await().atMost(Duration.ofSeconds(60)).pollInterval(Duration.ofMillis(100)).until(done);
    }

    private int jobs() {
        return jdbc.queryForObject(
                "SELECT count(*) FROM platform.jobrunr_jobs WHERE jobsignature LIKE '%ClipTranslationJob%'",
                Integer.class);
    }

    private long asked(String path) {
        return AI.calls.stream().filter(call -> call.path().equals(path)).count();
    }

    @Test
    void aNewClipOpensWithItsTimesAndIsTranslatedLater() throws IOException {
        AI.answer =
                call ->
                        AiServer.ok(
                                agreed(
                                        call.path().equals(PREPARATIONS)
                                                ? "clip-preparations"
                                                : "clip-translations",
                                        "result"));
        String clip = clip(TRANSCRIPT);
        reconcile.run();
        waitFor(() -> timing(clip).equals("READY"));
        assertThat(asked(TRANSLATIONS)).isZero();
        assertThat(detail("learner", clip).at("/clip/timed").asBoolean()).isTrue();
        assertThat(open("learner", clip, 0).data().path("translation").isNull()).isTrue();

        reconcile.run();
        reconcile.run();
        waitFor(() -> !translations(clip).contains(null));
        reconcile.run();
        translate(clip);
        assertThat(asked(PREPARATIONS)).isEqualTo(1);
        assertThat(asked(TRANSLATIONS)).isEqualTo(1);
        var call = AI.calls.getLast();
        assertThat(call.path()).isEqualTo(contract("clip-translations").path("path").asString());
        assertThat(call.body().path("input")).isEqualTo(agreed("clip-translations", "input"));
        assertThat(open("learner", clip, 0).data().path("translation").asString())
                .isEqualTo("Bob không thể ra bờ biển.");
        assertThat(tries(clip)).isZero();
    }

    @Test
    void sendsOnlyWhatIsMissingAndNoSound() throws IOException {
        String clip = ready("One. Two. Three. Four.");
        jdbc.update(
                "UPDATE practice.clip_sentence SET translation = 'Đã có.' WHERE sentence_index IN (0, 2)");
        AI.answer = ClipTranslationTest::translated;
        translate(clip);
        assertThat(AI.calls).extracting(Call::path).containsOnly(TRANSLATIONS);
        assertThat(AI.calls.stream().map(ClipTranslationTest::sent))
                .containsExactly(List.of("Two."), List.of("Four."));
        assertThat(translations(clip)).containsExactly("Đã có.", "vi Two.", "Đã có.", "vi Four.");
        assertThat(timing(clip)).isEqualTo("READY");
        translate(clip);
        assertThat(AI.calls).hasSize(2);
    }

    @Test
    void keepsWhatIsDoneWhenAiStopsHalfway() throws IOException {
        String clip = ready(String.join(" ", LONG));
        AI.answer = except(Map.of("Bravo", DOWN));
        assertThatThrownBy(() -> translate(clip)).isInstanceOf(AiUnavailableException.class);
        assertThat(translations(clip)).containsExactly("vi Alpha", null, null);
        assertThat(tries(clip)).isZero();
        var failed = AI.calls.getLast();

        AI.calls.clear();
        AI.answer = ClipTranslationTest::translated;
        translate(clip);
        assertThat(AI.calls.stream().map(ClipTranslationTest::sent))
                .containsExactly(LONG.subList(1, 2), LONG.subList(2, 3));
        // ai-service gives a request it knows its first answer, without another payment.
        assertThat(requestId(AI.calls.getFirst())).isEqualTo(requestId(failed));
        assertThat(translations(clip)).containsExactly("vi Alpha", "vi Bravo", "vi Coast");
    }

    @Test
    void goesOnAfterARefusalAndAsksItTheSameWayUntilTheRoundIsOver() throws IOException {
        // Alpha and Delta would fit into one request once Bravo is done.
        String clip = ready("Alpha one. Bravo" + " word".repeat(598) + ". Delta one. Coast one.");
        AI.answer = except(Map.of("Alpha", REFUSED, "Delta", DOWN));
        assertThatThrownBy(() -> translate(clip)).isInstanceOf(AiUnavailableException.class);
        assertThat(translations(clip)).containsExactly(null, "vi Bravo", null, null);
        assertThat(tries(clip)).isZero();
        var before = AI.calls.stream().map(ClipTranslationTest::requestId).toList();

        AI.calls.clear();
        AI.answer = except(Map.of("Alpha", REFUSED));
        translate(clip);
        assertThat(AI.calls.stream().map(ClipTranslationTest::requestId))
                .containsExactly(before.getFirst(), before.getLast());
        assertThat(translations(clip)).containsExactly(null, "vi Bravo", "vi Delta", "vi Coast");
        assertThat(tries(clip)).isEqualTo(1);
    }

    @Test
    void asksForLessTogetherAfterARefusal() throws IOException {
        String half = " word".repeat(80) + ".";
        String clip = ready("Alpha" + half + " Bravo" + half + " Coast" + half);
        AI.answer = call -> REFUSED;
        translate(clip);
        assertThat(AI.calls).hasSize(1);
        AI.answer = except(Map.of("Bravo", REFUSED));
        translate(clip);
        assertThat(AI.calls).hasSize(4);
        assertThat(translations(clip)).containsExactly("vi Alpha", null, "vi Coast");
        assertThat(tries(clip)).isEqualTo(2);
        // The same words, but another round is another request.
        translate(clip);
        assertThat(AI.calls.stream().map(ClipTranslationTest::requestId)).doesNotHaveDuplicates();
    }

    @Test
    void stopsAfterFiveRefusals(CapturedOutput output) throws IOException {
        String clip = ready(TRANSCRIPT);
        AI.answer = call -> REFUSED;
        int before = jobs();
        for (int round = 1; round <= 5; round++) {
            int now = round;
            reconcile.run();
            waitFor(() -> tries(clip) == now);
        }
        reconcile.run();
        assertThat(jobs() - before).isEqualTo(5);
        translate(clip);
        assertThat(AI.calls).hasSize(5);
        assertThat(translations(clip)).containsOnlyNulls();
        assertThat(timing(clip)).isEqualTo("READY");
        assertThat(output.getAll())
                .containsOnlyOnce("Clip " + clip + " stays without 2 translations")
                .doesNotContain("coast", "Oanh");
    }

    @Test
    void aBrokenAnswerIsARefusal() throws IOException {
        String clip = ready(TRANSCRIPT);
        for (String broken :
                List.of(
                        "{}",
                        "{\"translations\":[]}",
                        "{\"translations\":[\"Một\"]}",
                        "{\"translations\":[\"Một\",null]}",
                        "{\"translations\":[\"Một\",\" \"]}",
                        "{\"translations\":[\"Một\",\"Hai\",\"Ba\"]}")) {
            jdbc.update("UPDATE practice.clip SET translation_tries = 0");
            AI.answer = call -> AiServer.ok(JSON.readTree(broken));
            translate(clip);
            assertThat(translations(clip)).as(broken).containsOnlyNulls();
            assertThat(tries(clip)).as(broken).isEqualTo(1);
        }
    }

    @Test
    void anOutageCostsNoTry() throws IOException {
        String clip = ready(TRANSCRIPT);
        for (int i = 0; i < 7; i++)
            assertThatThrownBy(() -> translate(clip)).isInstanceOf(AiUnavailableException.class);
        assertThat(tries(clip)).isZero();
        assertThat(AI.calls.stream().map(ClipTranslationTest::requestId).distinct()).hasSize(1);
    }

    @Test
    void neverWritesOldTranslationsNextToNewSentences() throws IOException {
        String clip = ready(TRANSCRIPT);
        jdbc.update("UPDATE practice.clip SET translation_tries = 3");
        var old = preparation(clip);
        int before = jobs();
        AI.answer =
                call -> {
                    rewrite(testOf(clip), "Hello. Bye.");
                    clips.compareWithContent();
                    return translated(call);
                };
        translate(clip);
        assertThat(translations(clip)).containsExactly(null, null);
        assertThat(tries(clip)).as("other sentences start again").isZero();

        // Not before the new sentences have their times, and not for a job from before.
        reconcile.run();
        translation.run(UUID.fromString(clip), old, 3);
        translation.run(UUID.fromString(clip), old, 0);
        assertThat(jobs()).isEqualTo(before);
        assertThat(asked(TRANSLATIONS)).isEqualTo(1);
    }

    @Test
    void keepsATranslationThatAnotherRunStored() throws IOException {
        String clip = ready(TRANSCRIPT);
        AI.answer =
                call -> {
                    jdbc.update(
                            "UPDATE practice.clip_sentence SET translation = 'Trước.' WHERE sentence_index = 0");
                    return translated(call);
                };
        translate(clip);
        assertThat(translations(clip)).containsExactly("Trước.", "vi Well-known,");
    }

    @Test
    void aClosedClipIsLeftAlone() throws IOException {
        String clip = ready(TRANSCRIPT);
        jdbc.update("UPDATE practice.clip SET open = false");
        int before = jobs();
        translate(clip);
        clips.enqueueUntranslated();
        assertThat(jobs()).isEqualTo(before);
        assertThat(AI.calls).isEmpty();
    }

    /** What V12 does to a clip that Azure found no times for. */
    @Test
    void newTimesKeepTranslationsAndResults() throws IOException {
        String clip = clip(TRANSCRIPT);
        jdbc.update("UPDATE practice.clip_sentence SET translation = 'Đã có ' || sentence_index");
        write("learner", clip, 0, "HARD", List.of("Bob", "", "", "", "", ""), List.of());
        jdbc.update(
                "UPDATE practice.clip SET timing = 'WAITING', preparation_id = gen_random_uuid()");
        // An answer that ai-service stored before BAND-109 still has a translation.
        var old = (ObjectNode) agreed("clip-preparations", "result");
        old.path("sentences").forEach(one -> ((ObjectNode) one).put("translation", "Khác"));
        AI.answer = call -> AiServer.ok(old);
        preparation.run(UUID.fromString(clip), preparation(clip));
        assertThat(timing(clip)).isEqualTo("READY");
        assertThat(translations(clip)).containsExactly("Đã có 0", "Đã có 1");
        assertThat(rows("sentence_practice")).isEqualTo(1);
        assertThat(rows("sentence_try")).isEqualTo(1);
        assertThat(detail("learner", clip).at("/clip/dictationDone").asInt()).isEqualTo(1);
    }

    @Test
    void needsAiButNotShadowing() throws IOException {
        String clip = ready(TRANSCRIPT);
        AI.answer = ClipTranslationTest::translated;
        int before = jobs();
        level("AI", "OFF");
        reconcile.run();
        assertThat(jobs()).isEqualTo(before);
        level("AI", "EVERYONE");
        level("SHADOWING", "OFF");
        reconcile.run();
        waitFor(() -> !translations(clip).contains(null));
    }
}
