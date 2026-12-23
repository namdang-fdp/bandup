package com.bandup.modules.practice.dictation;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

class DictationTest extends PracticeApiTestBase {
    private static final String TRANSCRIPT = "Zebras drink quietly. The lamp hums at night.";

    /** One listening part with audio and the transcript above. */
    private ObjectNode listening() throws IOException {
        var request = withMedia(vstep(TestKind.PART, Skill.LISTENING));
        ((ObjectNode) request.at("/sections/0/content")).put("transcript", TRANSCRIPT);
        return request;
    }

    private static String clips(String test) {
        return "/dictations/" + test;
    }

    private static String clip(String test, String clip) {
        return clips(test) + "/clips/" + clip;
    }

    private Reply get(String user, String path) {
        return api.send("GET", path, user, null);
    }

    private Reply check(String user, String clipPath, int index, String text) {
        var body = JSON.createObjectNode().put("text", text);
        return api.send("POST", clipPath + "/sentences/" + index, user, body.toString());
    }

    @Test
    void playsTheAudioWithoutTheTranscript() throws IOException {
        String test = published(listening());
        var list = get("learner", clips(test));
        assertThat(list.status()).isEqualTo(200);
        assertThat(list.data().size()).isEqualTo(1);
        var summary = list.data().get(0);
        assertThat(summary.path("partCode").asString()).isEqualTo("LISTENING_PART_1");
        assertThat(summary.path("sentenceCount").asInt()).isEqualTo(2);
        assertThat(summary.path("triedCount").asInt(-1)).isZero();

        var detail = get("learner", clip(test, id(summary)));
        assertThat(ObjectStorageTest.get(detail.data().at("/audioUrls/0").asString()).text())
                .isEqualTo("sound");
        assertThat(detail.data().path("wordCounts").toString()).isEqualTo("[3,5]");
        assertThat(detail.data().path("tried").isEmpty()).isTrue();
        assertThat(list.body() + "" + detail.body())
                .doesNotContainIgnoringCase("zebras", "quietly", "lamp", "hums");
    }

    @Test
    void checksAndRemembers() throws Exception {
        String test = published(listening());
        String clip = clip(test, id(get("learner", clips(test)).data().get(0)));
        var reply = check("learner", clip, 1, "the lamb hums at");
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        var result = reply.data();
        assertThat(result.path("sentence").asString()).isEqualTo("The lamp hums at night.");
        assertThat(result.path("index").asInt()).isEqualTo(1);
        assertThat(result.path("correctWords").asInt()).isEqualTo(3);
        assertThat(result.path("totalWords").asInt()).isEqualTo(5);
        assertThat(result.path("words").findValuesAsString("status"))
                .containsExactly("CORRECT", "WRONG", "CORRECT", "CORRECT", "MISSING");

        var detail = get("learner", clip);
        assertThat(detail.data().at("/tried/0")).isEqualTo(result);
        assertThat(detail.body().toString()).doesNotContainIgnoringCase("zebras");
        assertThat(progress("learner", test)).containsExactly(1, 3, 5);

        assertThat(check("learner", clip, 1, "The lamp hums at night").status()).isEqualTo(200);
        assertThat(progress("learner", test)).containsExactly(1, 5, 5);
        assertThat(rows("dictation_sentence")).isEqualTo(1);
        assertThat(progress("stranger", test)).containsExactly(0, 0, 0);

        assertThat(check("learner", clip, 0, "").data().path("sentence").asString())
                .isEqualTo("Zebras drink quietly.");
        assertThat(progress("learner", test)).containsExactly(2, 5, 8);
        assertThat(rows("attempt") + rows("score_result")).isZero();
    }

    private List<Integer> progress(String user, String test) {
        JsonNode clip = get(user, clips(test)).data().get(0);
        return List.of(
                clip.path("triedCount").asInt(),
                clip.path("correctWords").asInt(),
                clip.path("totalWords").asInt());
    }

    @Test
    void firstTriesMayArriveTogether() throws Exception {
        String test = published(listening());
        String clip = clip(test, id(get("learner", clips(test)).data().get(0)));
        Callable<Integer> call = () -> check("learner", clip, 0, "zebras").status();
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(8)) {
            for (var result : pool.invokeAll(Collections.nCopies(8, call)))
                statuses.add(result.get());
        }
        assertThat(statuses).hasSize(8).containsOnly(200);
        assertThat(rows("dictation_sentence")).isEqualTo(1);
    }

    @Test
    void refusesWhatIsNotThere() throws IOException {
        String test = published(listening());
        String clip = id(get("learner", clips(test)).data().get(0));
        String other = published(listening());
        String draft = stored(vstep(TestKind.PART, Skill.LISTENING), "DRAFT");
        for (String path : List.of(clips(draft), clips(unknownId()), clip(other, clip)))
            assertThat(get("learner", path).status()).as(path).isEqualTo(404);
        for (int index : List.of(-1, 2))
            assertThat(check("learner", clip(test, clip), index, "x").status()).isEqualTo(404);
        assertThat(check("learner", clip(other, clip), 0, "x").status()).isEqualTo(404);
        assertThat(check("learner", clip(test, clip), 0, null).status()).isEqualTo(400);
        assertThat(check("learner", clip(test, clip), 0, "x".repeat(2001)).status()).isEqualTo(400);
        assertThat(get(null, clips(test)).status()).isEqualTo(401);
        assertThat(check(null, clip(test, clip), 0, "x").status()).isEqualTo(401);

        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", test);
        assertThat(get("learner", clips(test)).error()).isEqualTo("TEST_NOT_OPEN");
        assertThat(get("learner", clip(test, clip)).error()).isEqualTo("TEST_NOT_OPEN");
        assertThat(check("learner", clip(test, clip), 0, "x").error()).isEqualTo("TEST_NOT_OPEN");
        assertThat(rows("dictation_sentence")).isZero();
    }
}
