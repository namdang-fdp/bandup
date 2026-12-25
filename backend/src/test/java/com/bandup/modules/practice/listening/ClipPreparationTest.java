package com.bandup.modules.practice.listening;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.infrastructure.ai.AiServer;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.listening.job.ClipPreparationJob;
import com.bandup.modules.practice.listening.job.ClipReconcileJob;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** From a published test to sentences with times. */
class ClipPreparationTest extends ListeningTestBase {
    @Autowired ClipReconcileJob reconcile;
    @Autowired ClipPreparationJob preparation;

    private void prepare(String clip) {
        preparation.run(UUID.fromString(clip), preparation(clip));
    }

    private Map<String, Object> row(String clip) {
        return jdbc.queryForMap("SELECT * FROM practice.clip WHERE id = ?::uuid", clip);
    }

    private String timing(String clip) {
        return (String) row(clip).get("timing");
    }

    private List<String> texts(String clip) {
        return jdbc.queryForList(
                "SELECT text FROM practice.clip_sentence WHERE clip_id = ?::uuid ORDER BY sentence_index",
                String.class,
                clip);
    }

    /** As if the author had replaced it: content then has a new version. */
    private void rewrite(String test, String transcript) {
        jdbc.update(
                "UPDATE content.section SET content = jsonb_set(content, '{transcript}', to_jsonb(?::text)) WHERE test_id = ?::uuid",
                transcript,
                test);
        jdbc.update(
                "UPDATE content.test SET published_at = clock_timestamp() WHERE id = ?::uuid",
                test);
    }

    @Test
    void cutsAClipOnceAndClosesItWithItsTest() throws IOException {
        String test = published(listening(TRANSCRIPT));
        published(vstep(TestKind.PART, Skill.READING));
        stored(listening(TRANSCRIPT), "DRAFT");
        clips.compareWithContent();
        String clip = clipOf(test);
        assertThat(rows("clip")).isEqualTo(1);
        assertThat(texts(clip))
                .containsExactly("Bob can't go to the coast.", "Well-known, Ms Oanh!");
        assertThat(row(clip))
                .containsEntry("source", "VSTEP")
                .containsEntry("part_code", "LISTENING_PART_1")
                .containsEntry("media_kind", "AUDIO")
                .containsEntry("timing", "WAITING")
                .containsEntry("open", true);

        assertThat(
                        write(
                                        "learner",
                                        clip,
                                        0,
                                        "HARD",
                                        List.of("Bob", "", "", "", "", ""),
                                        List.of())
                                .status())
                .isEqualTo(200);
        var before = row(clip);
        clips.compareWithContent();
        assertThat(row(clip)).isEqualTo(before);
        assertThat(rows("clip_sentence")).isEqualTo(2);

        status(test, "ARCHIVED");
        clips.compareWithContent();
        assertThat(row(clip)).containsEntry("open", false);
        assertThat(get("learner", "/" + clip).status()).isEqualTo(404);
        assertThat(rows("sentence_practice")).isEqualTo(1);

        // Back with the very same version.
        status(test, "PUBLISHED");
        clips.compareWithContent();
        assertThat(row(clip))
                .containsEntry("open", true)
                .containsEntry("preparation_id", before.get("preparation_id"));
        assertThat(detail("learner", clip).at("/clip/dictationDone").asInt()).isEqualTo(1);
    }

    @Test
    void onlyOtherSentencesForgetResults() throws IOException {
        String clip = clip(TRANSCRIPT);
        String test = testOf(clip);
        AI.answer = call -> AiServer.ok(result());
        prepare(clip);
        write("learner", clip, 0, "HARD", List.of("Bob", "", "", "", "", ""), List.of());
        var before = row(clip);

        rewrite(test, "Question 1.\nBob can't go to the coast. **Well-known, Ms Oanh!**");
        clips.compareWithContent();
        assertThat(row(clip).get("source_version")).isNotEqualTo(before.get("source_version"));
        assertThat(row(clip)).containsEntry("preparation_id", before.get("preparation_id"));
        assertThat(timing(clip)).isEqualTo("READY");
        assertThat(rows("sentence_practice")).isEqualTo(1);

        rewrite(test, "Bob can go to the coast. Well-known, Ms Oanh! Bye.");
        clips.compareWithContent();
        assertThat(texts(clip))
                .containsExactly("Bob can go to the coast.", "Well-known, Ms Oanh!", "Bye.");
        assertThat(row(clip).get("preparation_id")).isNotEqualTo(before.get("preparation_id"));
        assertThat(timing(clip)).isEqualTo("WAITING");
        assertThat(row(clip).get("duration_ms")).isNull();
        assertThat(rows("sentence_practice")).isZero();
        assertThat(jdbc.queryForObject("SELECT text FROM practice.sentence_try", String.class))
                .isEqualTo("Bob can't go to the coast.");

        rewrite(test, "Questions 1 to 5.");
        clips.compareWithContent();
        assertThat(row(clip)).containsEntry("open", false);
    }

    @Test
    void storesWhatAiServiceFoundAndAsksOnce() throws IOException {
        AI.answer = call -> AiServer.ok(result());
        String clip = clip(TRANSCRIPT);
        reconcile.run();
        reconcile.run();
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() -> timing(clip).equals("READY"));
        reconcile.run();
        prepare(clip);

        assertThat(AI.calls).hasSize(1);
        var call = AI.calls.getFirst();
        assertThat(call.path()).isEqualTo(contract("clip-preparations").path("path").asString());
        assertThat(call.body().path("requestId").asString())
                .isEqualTo(preparation(clip).toString());
        var sent = (ObjectNode) call.body().path("input");
        assertThat(sent.remove("mediaUrl").asString()).contains("/media/content-audio/");
        var agreed = (ObjectNode) contract("clip-preparations").path("input");
        agreed.remove("mediaUrl");
        assertThat(sent).isEqualTo(agreed);

        var shown = detail("learner", clip);
        assertThat(shown.at("/clip/timed").asBoolean()).isTrue();
        assertThat(shown.at("/clip/durationMs").asInt()).isEqualTo(60120);
        assertThat(shown.at("/sentences/0/startMs").asInt()).isEqualTo(400);
        assertThat(shown.at("/sentences/0/endMs").asInt()).isEqualTo(2310);
        assertThat(shown.at("/sentences/1/startMs").isNull()).isTrue();
        var opened = open("learner", clip, 1).data();
        assertThat(opened.path("words").toString())
                .isEqualTo(
                        "[{\"text\":\"Well\",\"ipa\":\"wel\"},{\"text\":\"known,\",\"ipa\":\"noʊn\"},{\"text\":\"Ms\",\"ipa\":\"mɪz\"},{\"text\":\"Oanh!\",\"ipa\":null}]");
        assertThat(opened.path("translation").isNull()).isTrue();
        assertThat(open("learner", clip, 0).data().path("translation").asString())
                .isEqualTo("Bob không thể ra bờ biển.");
    }

    private static JsonNode result() {
        try {
            return contract("clip-preparations").path("result");
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @Test
    void keepsTheRestWhenTheTimesCannotBeTrusted() throws IOException {
        var untimed = (ObjectNode) result();
        untimed.put("timed", false);
        AI.answer = call -> AiServer.ok(untimed);
        String clip = clip(TRANSCRIPT);
        prepare(clip);
        assertThat(timing(clip)).isEqualTo("NONE");
        assertThat(detail("learner", clip).at("/clip/timed").asBoolean(true)).isFalse();
        assertThat(detail("learner", clip).at("/sentences/0/startMs").isNull()).isTrue();
        assertThat(open("learner", clip, 0).data().at("/words/0/ipa").asString()).isEqualTo("bɑːb");
    }

    @Test
    void givesUpOnlyWhenAskingAgainIsUseless() throws IOException {
        String clip = clip(TRANSCRIPT);
        AI.answer = call -> AiServer.error(503, "AI_UNAVAILABLE");
        assertThatThrownBy(() -> prepare(clip)).isInstanceOf(AiUnavailableException.class);
        assertThat(timing(clip)).isEqualTo("WAITING");
        AI.answer = call -> AiServer.error(422, "MEDIA_TOO_LONG");
        prepare(clip);
        assertThat(timing(clip)).isEqualTo("NONE");

        for (String broken :
                List.of(
                        "{\"durationMs\":0}",
                        "{\"sentences\":[]}",
                        "{\"sentences\":[null,null]}",
                        "{\"sentences\":[{\"startMs\":5,\"endMs\":5,\"ipa\":[1,2,3,4,5,6]},{\"ipa\":[1,2,3,4]}]}",
                        "{\"sentences\":[{\"startMs\":5,\"ipa\":[1,2,3,4,5,6]},{\"ipa\":[1,2,3,4]}]}",
                        "{\"sentences\":[{\"ipa\":[1,2,3,4,5]},{\"ipa\":[1,2,3,4]}]}")) {
            jdbc.update("UPDATE practice.clip SET timing = 'WAITING'");
            var answer = (ObjectNode) result();
            answer.setAll((ObjectNode) JSON.readTree(broken));
            AI.answer = call -> AiServer.ok(answer);
            prepare(clip);
            assertThat(timing(clip)).as(broken).isEqualTo("NONE");
            assertThat(detail("learner", clip).at("/clip/durationMs").isNull()).isTrue();
        }
    }

    @Test
    void severalFilesHaveNoTimes() throws IOException {
        var request = listening(TRANSCRIPT);
        attach(
                request.at("/sections/0"),
                "AUDIO",
                upload("reviewer", "AUDIO", "audio/mpeg", "two"));
        String test = published(request);
        clips.compareWithContent();
        String clip = clipOf(test);
        prepare(clip);
        assertThat(timing(clip)).isEqualTo("NONE");
        assertThat(detail("learner", clip).path("mediaUrls").size()).isEqualTo(2);
        assertThat(AI.calls).isEmpty();
    }

    @Test
    void ignoresAnAnswerThatComesTooLate() throws IOException {
        String clip = clip(TRANSCRIPT);
        String test = testOf(clip);
        AI.answer =
                call -> {
                    rewrite(test, "Hello. Bye.");
                    clips.compareWithContent();
                    return AiServer.ok(result());
                };
        prepare(clip);
        assertThat(texts(clip)).containsExactly("Hello.", "Bye.");
        assertThat(timing(clip)).isEqualTo("WAITING");
        assertThat(row(clip).get("duration_ms")).isNull();

        // Closed in content, but not noticed here yet: it may come back.
        status(test, "ARCHIVED");
        prepare(clip);
        assertThat(timing(clip)).isEqualTo("WAITING");
        clips.compareWithContent();
        prepare(clip);
        assertThat(AI.calls).hasSize(1);
    }
}
