package com.bandup.modules.practice.listening;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.CommittedEvents;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.event.SentencePracticedEvent;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ConfigurableApplicationContext;

import tools.jackson.databind.JsonNode;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** The library, and writing sentences down. */
class ListeningTest extends ListeningTestBase {
    @Autowired ConfigurableApplicationContext context;

    private static final List<String> RIGHT = List.of("bob", "CANT", "go", "to", "the", "coast");
    private static final List<String> NOTHING = Collections.nCopies(6, "");

    private JsonNode list(String user, String query) {
        var reply = get(user, query);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.body();
    }

    @Test
    void listsClipsWithMyProgressNewestFirst() throws IOException {
        String older = clip(TRANSCRIPT);
        String test = published(withMedia(ielts(TestKind.PART, Skill.LISTENING)));
        clips.compareWithContent();
        String newer = clipOf(test);
        write("learner", older, 0, "HARD", RIGHT, List.of());
        write("learner", older, 1, "HARD", List.of("", "", "", ""), List.of());

        var all = list("learner", "");
        assertThat(all.path("data").findValuesAsString("id")).containsExactly(newer, older);
        assertThat(all.at("/meta/total").asInt()).isEqualTo(2);
        var mine = all.at("/data/1");
        assertThat(mine.path("source").asString()).isEqualTo("VSTEP");
        assertThat(mine.path("partCode").asString()).isEqualTo("LISTENING_PART_1");
        assertThat(mine.path("testTitle").asString()).isNotBlank();
        assertThat(mine.path("sentenceCount").asInt()).isEqualTo(2);
        assertThat(mine.path("dictationDone").asInt()).isEqualTo(2);
        assertThat(mine.path("shadowingDone").asInt(-1)).isZero();
        assertThat(mine.path("lastPractisedAt").isNull()).isFalse();
        assertThat(mine.path("timed").asBoolean(true)).isFalse();
        assertThat(mine.path("posterUrl").isNull()).isTrue();
        assertThat(all.at("/data/0/lastPractisedAt").isNull()).isTrue();
        assertThat(list("stranger", "").at("/data/1/dictationDone").asInt(-1)).isZero();

        assertThat(list("learner", "?source=IELTS").path("data").findValuesAsString("id"))
                .containsExactly(newer);
        assertThat(list("learner", "?page=1&size=1").path("data").findValuesAsString("id"))
                .containsExactly(older);
        // Lessons are not here yet; the filters still have to reach the columns.
        jdbc.update(
                "UPDATE practice.clip SET topic = 'DAILY_LIFE', level = 'B1' WHERE id = ?::uuid",
                older);
        assertThat(
                        list("learner", "?topic=DAILY_LIFE&level=B1")
                                .path("data")
                                .findValuesAsString("id"))
                .containsExactly(older);
        assertThat(list("learner", "?topic=DAILY_LIFE&level=B2").path("data").size()).isZero();
        assertThat(get("learner", "?level=X9").status()).isEqualTo(400);
        assertThat(get(null, "").status()).isEqualTo(401);
    }

    @Test
    void filesAClipUnderTheTopicOfItsPart() throws IOException {
        String test = published(listening(TRANSCRIPT));
        String part =
                jdbc.queryForObject(
                        "SELECT id::text FROM content.section WHERE test_id = ?::uuid AND order_index = 0",
                        String.class,
                        test);
        jdbc.update("UPDATE content.section SET topic = 'TRAVEL' WHERE id = ?::uuid", part);
        clips.compareWithContent();
        assertThat(list("learner", "?topic=TRAVEL").path("data").findValuesAsString("id"))
                .containsExactly(clipOf(test));

        var named =
                api.send(
                        "PATCH",
                        ADMIN_TESTS + "/" + test + "/parts/" + part,
                        "reviewer",
                        "{\"topic\":\"NATURE\"}");
        assertThat(named.status()).isEqualTo(204);

        await().atMost(Duration.ofSeconds(30))
                .untilAsserted(() ->
                        assertThat(
                                        list("learner", "?topic=NATURE")
                                                .path("data")
                                                .findValuesAsString("id"))
                                .containsExactly(clipOf(test)));
    }

    @Test
    void listsOnlyWhatIPractisedTheLatestFirst() throws IOException {
        String older = clip(TRANSCRIPT);
        String test = published(withMedia(ielts(TestKind.PART, Skill.LISTENING)));
        clips.compareWithContent();
        String newer = clipOf(test);
        assertThat(list("learner", "?practised=true").path("data").size()).isZero();

        int words = detail("learner", newer).at("/sentences/0/wordCount").asInt();
        var first = write("learner", newer, 0, "HARD", Collections.nCopies(words, ""), List.of());
        assertThat(first.status()).isEqualTo(200);
        assertThat(write("learner", older, 0, "HARD", RIGHT, List.of()).status()).isEqualTo(200);

        var mine = list("learner", "?practised=true");
        assertThat(mine.path("data").findValuesAsString("id")).containsExactly(older, newer);
        assertThat(mine.at("/meta/total").asInt()).isEqualTo(2);
        assertThat(
                        list("learner", "?practised=true&source=IELTS&size=1")
                                .at("/data/0/id")
                                .asString())
                .isEqualTo(newer);
        assertThat(list("stranger", "?practised=true").path("data").size()).isZero();
    }

    @Test
    void showsTextOnlyOfSentencesIPractised() throws IOException {
        String clip = clip(TRANSCRIPT);
        var fresh = detail("learner", clip);
        assertThat(ObjectStorageTest.get(fresh.at("/mediaUrls/0").asString()).text())
                .isEqualTo("sound");
        assertThat(fresh.path("speechScoring").asBoolean()).isTrue();
        assertThat(fresh.path("burnedInCaptions").asBoolean(true)).isFalse();
        assertThat(fresh.path("sentences").findValuesAsString("wordCount"))
                .containsExactly("6", "4");

        var opened = open("learner", clip, 0).data();
        assertThat(opened.path("text").asString()).isEqualTo("Bob can't go to the coast.");
        assertThat(opened.path("words").findValuesAsString("text"))
                .containsExactly("Bob", "can't", "go", "to", "the", "coast.");
        assertThat(opened.at("/words/0/ipa").isNull()).isTrue();
        assertThat(opened.path("givenOnEasy").size()).isEqualTo(3);
        assertThat(opened.path("givenOnMedium").size()).isEqualTo(1);
        assertThat(open("stranger", clip, 0).data()).isEqualTo(opened);
        // Opening alone is not a result.
        assertThat(detail("learner", clip).path("sentences").toString())
                .doesNotContain("Bob", "Oanh");

        write("learner", clip, 0, "HARD", NOTHING, List.of());
        var after = detail("learner", clip).path("sentences");
        assertThat(after.at("/0/text").asString()).isEqualTo("Bob can't go to the coast.");
        assertThat(after.at("/0/dictation/tries").asInt()).isEqualTo(1);
        assertThat(after.at("/0/shadowing").isNull()).isTrue();
        assertThat(after.at("/1/text").isNull()).isTrue();
        assertThat(detail("stranger", clip).path("sentences").toString())
                .doesNotContain("Bob", "tries");
    }

    @Test
    void scoresTheWordsThatWereNotGiven() throws IOException {
        String clip = clip(TRANSCRIPT);
        var perfect = write("learner", clip, 0, "HARD", RIGHT, List.of()).data();
        assertThat(perfect.path("score").asInt()).isEqualTo(100);
        assertThat(perfect.path("scoredWords").asInt()).isEqualTo(6);

        // One wrong, one revealed although it is right.
        var typed = new ArrayList<>(RIGHT);
        typed.set(2, "goes");
        var worse = write("learner", clip, 0, "HARD", typed, List.of(5, 5)).data();
        assertThat(worse.path("words").toString())
                .isEqualTo(
                        "[\"CORRECT\",\"CORRECT\",\"WRONG\",\"CORRECT\",\"CORRECT\",\"REVEALED\"]");
        assertThat(worse.path("score").asInt()).isEqualTo(67);
        assertThat(worse.path("bestScore").asInt()).isEqualTo(100);
        assertThat(worse.path("correctWords").asInt()).isEqualTo(4);
        var progress = detail("learner", clip).at("/sentences/0/dictation");
        assertThat(progress.path("lastScore").asInt()).isEqualTo(67);
        assertThat(progress.path("bestScore").asInt()).isEqualTo(100);
        assertThat(progress.path("tries").asInt()).isEqualTo(2);

        // Given words do not count, whatever the browser says about them.
        var given = open("learner", clip, 0).data().path("givenOnEasy");
        var easy = write("learner", clip, 0, "EASY", NOTHING, List.of(given.get(0).asInt())).data();
        assertThat(easy.path("scoredWords").asInt()).isEqualTo(3);
        assertThat(easy.path("score").asInt(-1)).isZero();
        for (var place : given)
            assertThat(easy.path("words").get(place.asInt()).asString()).isEqualTo("GIVEN");
        assertThat(rows("sentence_practice")).isEqualTo(1);
        assertThat(rows("attempt") + rows("score_result")).isZero();
    }

    @Test
    void savesThatArriveTogetherKeepTheBestScoreAndEveryTry() throws Exception {
        String clip = clip(TRANSCRIPT);
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            var words = i == 3 ? RIGHT : NOTHING;
            calls.add(() -> write("learner", clip, 0, "HARD", words, List.of()).status());
        }
        try (var pool = Executors.newFixedThreadPool(8);
                var events = new CommittedEvents<>(context, SentencePracticedEvent.class)) {
            for (var result : pool.invokeAll(calls)) assertThat(result.get()).isEqualTo(200);
            assertThat(events.all())
                    .hasSize(8)
                    .allMatch(event -> event.userId().toString().equals(userId("learner")))
                    .allMatch(event -> event.clipId().toString().equals(clip))
                    .allMatch(event -> event.mode().equals("DICTATION"))
                    .extracting(SentencePracticedEvent::id)
                    .containsExactlyInAnyOrderElementsOf(
                            jdbc.queryForList("SELECT id FROM practice.sentence_try", UUID.class));
        }
        var progress = detail("learner", clip).at("/sentences/0/dictation");
        assertThat(progress.path("bestScore").asInt()).isEqualTo(100);
        assertThat(progress.path("tries").asInt()).isEqualTo(8);
        assertThat(rows("sentence_practice")).isEqualTo(1);
    }

    @Test
    void refusesWhatIsNotThere() throws IOException {
        String clip = clip(TRANSCRIPT);
        for (int index : List.of(-1, 2)) {
            assertThat(open("learner", clip, index).status()).isEqualTo(404);
            assertThat(write("learner", clip, index, "HARD", RIGHT, List.of()).status())
                    .isEqualTo(404);
        }
        assertThat(get("learner", "/" + unknownId()).status()).isEqualTo(404);
        assertThat(open("learner", unknownId(), 0).status()).isEqualTo(404);
        assertThat(write("learner", clip, 0, "HARD", RIGHT.subList(1, 6), List.of()).status())
                .isEqualTo(400);
        assertThat(write("learner", clip, 0, "HARD", RIGHT, List.of(6)).status()).isEqualTo(400);
        assertThat(write("learner", clip, 0, "HARD", RIGHT, List.of(-1)).status()).isEqualTo(400);
        assertThat(write("learner", clip, 0, null, RIGHT, List.of()).status()).isEqualTo(400);
        assertThat(get(null, "/" + clip).status()).isEqualTo(401);
        assertThat(open(null, clip, 0).status()).isEqualTo(401);
        assertThat(write(null, clip, 0, "HARD", RIGHT, List.of()).status()).isEqualTo(401);

        // Content closes the recording at once; the rest follows with the next comparison.
        status(testOf(clip), "ARCHIVED");
        assertThat(get("learner", "/" + clip).status()).isEqualTo(404);
        clips.compareWithContent();
        assertThat(open("learner", clip, 0).status()).isEqualTo(404);
        assertThat(write("learner", clip, 0, "HARD", RIGHT, List.of()).status()).isEqualTo(404);
        assertThat(list("learner", "").path("data").size()).isZero();
        assertThat(rows("sentence_practice")).isZero();
    }
}
