package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.vocabulary.job.WordMeaningJob;
import com.bandup.modules.vocabulary.job.WordMeaningTimeoutJob;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

/** What becomes of saved words after handing in, which has to work whatever happens here. */
@ExtendWith(OutputCaptureExtension.class)
class ReadingWordsTest extends ReadingApiTestBase {
    private static final String MEANINGS = "/internal/v1/word-meanings";

    @Autowired WordMeaningJob job;
    @Autowired WordMeaningTimeoutJob timeout;

    /** Saved words have stopped leaving the server, whatever the old switch says. */
    @AfterEach
    void nothingWasSentToAi() {
        assertThat(asked()).isZero();
    }

    private long asked() {
        return AI.calls.stream().filter(call -> call.path().equals(MEANINGS)).count();
    }

    private static List<String> statuses(JsonNode words) {
        return words.path("saved")
                .valueStream()
                .map(word ->
                        word.path("term").asString()
                                + " "
                                + (word.path("id").isNull() ? "-" : word.path("status").asString()))
                .toList();
    }

    /** Waits until the job has looked at every word and none waits any more. */
    private JsonNode settled(String user, String attempt) {
        await().atMost(Duration.ofSeconds(60))
                .pollInterval(Duration.ofMillis(100))
                .until(() ->
                        statuses(wordsOf(user, attempt)).stream()
                                .noneMatch(one -> one.endsWith(" -") || one.endsWith("WAITING")));
        return wordsOf(user, attempt);
    }

    private String savedDeck(String user) {
        var ids =
                jdbc.queryForList(
                        "SELECT id::text FROM vocabulary.deck WHERE saved_words AND owner_id = ?::uuid",
                        String.class,
                        userId(user));
        assertThat(ids).hasSizeLessThanOrEqualTo(1);
        return ids.isEmpty() ? null : ids.getFirst();
    }

    /** Old attempts have no rows: they were handed in before words became cards. */
    private String old(String attempt) {
        jdbc.update(
                "UPDATE practice.attempt SET submitted_at = now() - interval '1 day' WHERE id = ?::uuid",
                attempt);
        jdbc.update("DELETE FROM vocabulary.saved_word");
        jdbc.update("DELETE FROM vocabulary.deck WHERE saved_words");
        return attempt;
    }

    private JsonNode add(String user, String attempt, String cardId) {
        var request = JSON.createObjectNode();
        if (cardId != null) request.put("cardId", cardId);
        var reply = call("POST", user, ATTEMPTS + "/" + attempt + "/words", request);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private static List<String> meanings(JsonNode word) {
        return word.path("senses")
                .valueStream()
                .map(sense -> sense.path("meaningVi").asString())
                .toList();
    }

    private Reply choose(String user, JsonNode word, String meaning, String partOfSpeech) {
        var request = JSON.createObjectNode().put("meaningVi", meaning);
        if (partOfSpeech != null) request.put("partOfSpeech", partOfSpeech);
        return call("PUT", user, "/saved-words/" + id(word), request);
    }

    @Test
    void savedWordsBecomeCards(CapturedOutput output) {
        level("WORD_MEANINGS", "EVERYONE");
        explain("tide", "/taɪd/", null, "noun", "thuỷ triều");
        explain("harbour wall", "một nghĩa khác");
        explain("sailors", "một nghĩa khác");
        String test = published(TITLE);
        created("learner", deck("Mine", "sailors", "thuỷ thủ"));
        sharedFor(test, "harbour wall", "tường cảng");
        String attempt =
                handedIn("learner", test, word("harbour wall"), word("tide"), word("Sailors"));
        var words = settled("learner", attempt);

        assertThat(statuses(words))
                .containsExactly("harbour wall READY", "tide READY", "Sailors KNOWN_BEFORE");
        assertThat(words.at("/saved/0/meaningVi").asString()).isEqualTo("tường cảng");
        assertThat(words.at("/saved/0/needsCheck").asBoolean())
                .as("the deck of the passage has the right meaning")
                .isFalse();
        assertThat(words.at("/saved/1/meaningVi").asString()).isEqualTo("thuỷ triều");
        assertThat(words.at("/saved/1/partOfSpeech").asString()).isEqualTo("noun");
        assertThat(words.at("/saved/1/ipa").asString()).isEqualTo("/taɪd/");
        assertThat(words.at("/saved/1/byAi").asBoolean()).isFalse();
        assertThat(words.at("/saved/1/needsCheck").asBoolean()).as("one meaning").isFalse();
        assertThat(words.at("/saved/2/meaningVi").asString()).isEqualTo("thuỷ thủ");
        assertThat(words.at("/saved/2/deckTitle").asString()).isEqualTo("Mine");
        assertThat(words.at("/saved/2/senses")).as("nothing to choose").isEmpty();

        var deck = opened("learner", savedDeck("learner"));
        assertThat(deck.path("title").asString()).isEqualTo("Từ tôi đã lưu");
        assertThat(terms(deck)).containsExactlyInAnyOrder("harbour wall", "tide");
        assertThat(output.getAll()).doesNotContain("Sentence of tide");
    }

    @Test
    void ofSeveralMeaningsTheFirstIsTakenUntilIChoose() {
        explain("tide", "/taɪd/", null, "noun", "thuỷ triều", "noun", "xu hướng", "verb", "trôi");
        String attempt = handedIn("learner", published(TITLE), word("tide"));
        var word = settled("learner", attempt).at("/saved/0");
        assertThat(word.path("status").asString()).isEqualTo("READY");
        assertThat(word.path("needsCheck").asBoolean()).isTrue();
        assertThat(word.path("meaningVi").asString()).isEqualTo("thuỷ triều");
        assertThat(meanings(word)).containsExactly("thuỷ triều", "xu hướng", "trôi");
        assertThat(word.at("/senses/2/partOfSpeech").asString()).isEqualTo("verb");
        assertThat(word.at("/senses/2/fromDictionary").asBoolean()).isTrue();

        for (String user : OTHERS)
            assertThat(choose(user, word, "trôi", "verb").status()).as(user).isEqualTo(404);
        assertThat(choose("learner", word, "trôi", "x".repeat(51)).status()).isEqualTo(400);
        assertThat(wordsOf("learner", attempt).at("/saved/0/needsCheck").asBoolean()).isTrue();

        var chosen = choose("learner", word, "trôi", "verb").data();
        assertThat(chosen.path("needsCheck").asBoolean()).isFalse();
        assertThat(chosen.path("partOfSpeech").asString()).isEqualTo("verb");
        assertThat(meanings(chosen)).as("to choose again").hasSize(3);
        assertThat(choose("learner", word, "xu hướng", "noun").status()).isEqualTo(200);
        var after = wordsOf("learner", attempt).at("/saved/0");
        assertThat(after.path("needsCheck").asBoolean()).isFalse();
        assertThat(after.path("meaningVi").asString()).isEqualTo("xu hướng");
        assertThat(after.path("partOfSpeech").asString()).isEqualTo("noun");
        assertThat(after.path("ipa").asString()).isEqualTo("/taɪd/");
        assertThat(rows("vocab_item")).isEqualTo(1);
    }

    @Test
    void keepingTheFirstMeaningIsAChoiceToo() {
        explain("tide", null, null, "noun", "thuỷ triều", "verb", "trôi");
        String attempt = handedIn("learner", published(TITLE), word("tide"));
        var word = settled("learner", attempt).at("/saved/0");
        assertThat(choose("learner", word, "thuỷ triều", "noun").status()).isEqualTo(200);
        assertThat(wordsOf("learner", attempt).at("/saved/0/needsCheck").asBoolean()).isFalse();
    }

    /** The web of the version before sends no part of speech. */
    @Test
    void aMeaningOfMyOwnDoesNotKeepThePartOfSpeechThatWasGuessed() {
        explain("tide", null, null, "noun", "thuỷ triều", "verb", "trôi");
        String attempt = handedIn("learner", published(TITLE), word("tide"));
        var word = settled("learner", attempt).at("/saved/0");
        var saved = choose("learner", word, "đợt sóng", null).data();
        assertThat(saved.path("needsCheck").asBoolean()).isFalse();
        assertThat(saved.path("partOfSpeech").isNull()).isTrue();
        choose("learner", word, "trôi", "verb");
        var corrected = choose("learner", word, "trôi đi", null).data();
        assertThat(corrected.path("partOfSpeech").asString()).isEqualTo("verb");
    }

    @Test
    void aFormFindsItsWord() {
        // A form only, a word that is also a form of another, and one with a base of its own.
        explain("sailor", "/ˈseɪlə/", null, "noun", "thuỷ thủ");
        explain("sailors", "/ˈseɪləz/", null);
        explain("day", "ngày");
        explain("turn", null, null, "verb", "quay", "noun", "lượt");
        explain("turns", null, "turn", "noun", "phiên");
        explain("child", "đứa trẻ");
        explain("children", null, "child");
        String test = published(TITLE);
        String attempt =
                handedIn("learner", test, word("Sailors"), word("turns"), word("Children"));
        var words = settled("learner", attempt);
        assertThat(words.at("/saved/0/term").asString()).isEqualTo("Sailors");
        assertThat(words.at("/saved/0/meaningVi").asString()).isEqualTo("thuỷ thủ");
        assertThat(words.at("/saved/0/ipa").asString()).isEqualTo("/ˈseɪləz/");
        assertThat(meanings(words.at("/saved/1"))).containsExactly("phiên", "quay", "lượt");
        assertThat(words.at("/saved/1/needsCheck").asBoolean()).isTrue();
        assertThat(words.at("/saved/2/meaningVi").asString()).isEqualTo("đứa trẻ");
        assertThat(words.at("/saved/2/ipa").isNull()).as("not that of the base").isTrue();
        assertThat(terms(opened("learner", savedDeck("learner"))))
                .containsExactlyInAnyOrder("Sailors", "turns", "Children");
    }

    @Test
    void sharedCardsComeBeforeTheDictionary() {
        explain("tide", "/x/", null, "noun", "Thuỷ triều", "verb", "trôi");
        String test = published(TITLE);
        var approved = deck("Sea");
        approved.putArray("items")
                .add(card("Tide", "thuỷ triều").put("partOfSpeech", "noun").put("ipa", "/taɪd/"));
        share("reviewer", id(created("reviewer", approved)));
        submit("reviewer", id(created("reviewer", deck("Waiting", "tide", "chưa duyệt"))));
        created("stranger", deck("Private", "tide", "của người khác"));

        var word = settled("learner", handedIn("learner", test, word("tide"))).at("/saved/0");
        assertThat(meanings(word)).as("each once").containsExactly("thuỷ triều", "trôi");
        assertThat(word.at("/senses/0/fromDictionary").asBoolean()).isFalse();
        assertThat(word.path("ipa").asString()).isEqualTo("/taɪd/");
    }

    @Test
    void aSharedCardExplainsWithoutADictionary() {
        String test = published(TITLE);
        share("reviewer", id(created("reviewer", deck("Sea", "tide", "thuỷ triều"))));
        var words = settled("learner", handedIn("learner", test, word("tide"), word("day")));
        assertThat(statuses(words)).containsExactly("tide READY", "day NEEDS_MEANING");
        assertThat(words.at("/saved/1/senses")).isEmpty();
    }

    @Test
    void theSameNewsTwiceMakesNothingTwice() throws Exception {
        explain("tide", "thuỷ triều");
        explain("harbour", "cảng");
        String test = published(TITLE);
        String attempt = handedIn("learner", test, word("tide"), word("harbour"));
        settled("learner", attempt);
        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Void> again =
                    () -> {
                        job.run(UUID.fromString(attempt));
                        return null;
                    };
            for (var done : pool.invokeAll(List.of(again, again))) done.get();
        }
        assertThat(rows("saved_word")).isEqualTo(2);
        assertThat(rows("vocab_item")).isEqualTo(2);
    }

    @Test
    void aWordSavedTwiceOrInTwoAttemptsHasOneCard() {
        explain("tide", "thuỷ triều");
        String test = published(TITLE);
        int second = TEXT.lastIndexOf("tide");
        String first = handedIn("learner", test, word("tide"), word("tide", second));
        assertThat(statuses(settled("learner", first)))
                .containsExactlyInAnyOrder("tide READY", "tide KNOWN_BEFORE");
        String next = handedIn("learner", test, word("tide"));
        assertThat(statuses(settled("learner", next))).containsExactly("tide KNOWN_BEFORE");
        assertThat(rows("vocab_item")).isEqualTo(1);
    }

    @Test
    void aCardIsOnlyTakenForExactlyTheSameWords() {
        String test = published(TITLE);
        sharedFor(test, "harbour wall", "tường cảng", "tide", "thuỷ triều");
        // Part of a longer card, one that only cuts through its card, and a whole one.
        String attempt =
                handedIn(
                        "learner",
                        test,
                        word("harbour"),
                        word("arbour wal"),
                        word("turns"),
                        word("tide"));
        assertThat(statuses(settled("learner", attempt)))
                .containsExactly(
                        "harbour NEEDS_MEANING",
                        "arbour wal READY",
                        "turns NEEDS_MEANING",
                        "tide READY");
    }

    @Test
    void aWordNobodyKnowsIsWrittenByTheLearner() {
        String attempt = handedIn("learner", published(TITLE), word("tide"));
        var word = settled("learner", attempt).at("/saved/0");
        assertThat(word.path("status").asString()).isEqualTo("NEEDS_MEANING");
        assertThat(savedDeck("learner")).isNull();

        String path = "/saved-words/" + id(word);
        var meaning = JSON.createObjectNode().put("meaningVi", " thuỷ triều ");
        for (String user : OTHERS)
            assertThat(call("PUT", user, path, meaning).status()).as(user).isEqualTo(404);
        assertThat(call("PUT", null, path, meaning).status()).isEqualTo(401);
        assertThat(
                        call("PUT", "learner", path, JSON.createObjectNode().put("meaningVi", " "))
                                .status())
                .isEqualTo(400);
        var saved = call("PUT", "learner", path, meaning);
        assertThat(saved.status()).as(saved.body().toString()).isEqualTo(200);
        assertThat(saved.data().path("status").asString()).isEqualTo("READY");
        assertThat(saved.data().path("meaningVi").asString()).isEqualTo("thuỷ triều");
        assertThat(saved.data().path("byAi").asBoolean()).isFalse();
        assertThat(terms(opened("learner", savedDeck("learner")))).containsExactly("tide");
    }

    /** Cards from the time when AI wrote the meanings. */
    @Test
    void whatILaterWriteIsNoLongerByAi() {
        explain("tide", "thuỷ triều");
        explain("sailors", "thuỷ thủ");
        String attempt = handedIn("learner", published(TITLE), word("tide"), word("Sailors"));
        settled("learner", attempt);
        jdbc.update("UPDATE vocabulary.vocab_item SET source = 'AI'");
        var words = wordsOf("learner", attempt);
        assertThat(words.at("/saved/0/byAi").asBoolean()).isTrue();
        var changed = choose("learner", words.at("/saved/0"), "nước lên", null);
        assertThat(changed.data().path("byAi").asBoolean()).isFalse();
        String deck = savedDeck("learner");
        var card =
                opened("learner", deck)
                        .path("items")
                        .valueStream()
                        .filter(item -> item.path("term").asString().equals("Sailors"))
                        .findFirst()
                        .orElseThrow();
        String path = DECKS + "/" + deck + "/items/" + id(card);
        call("PUT", "learner", path, card("Sailors", "thuỷ thủ"));
        assertThat(wordsOf("learner", attempt).at("/saved/1/byAi").asBoolean()).isTrue();
        call("PUT", "learner", path, card("Sailors", "người đi biển"));
        assertThat(wordsOf("learner", attempt).at("/saved/1/byAi").asBoolean()).isFalse();
    }

    /** The version before, still running during a release, may have left words with AI. */
    @Test
    void aWordThatStillWaitsForAiGoesToTheLearner() {
        String attempt = handedIn("learner", published(TITLE), word("tide"));
        settled("learner", attempt);
        jdbc.update("UPDATE vocabulary.saved_word SET status = 'WAITING', asked_at = now()");
        job.run(UUID.fromString(attempt));
        timeout.end();
        assertThat(statuses(wordsOf("learner", attempt))).containsExactly("tide WAITING");
        jdbc.update("UPDATE vocabulary.saved_word SET asked_at = now() - interval '7 minutes'");
        timeout.end();
        assertThat(statuses(wordsOf("learner", attempt))).containsExactly("tide NEEDS_MEANING");
        // Words from before the dictionary: nothing is made of them, but there is a list.
        explain("tide", "/taɪd/", null, "noun", "thuỷ triều", "verb", "trôi");
        job.run(UUID.fromString(attempt));
        var word = wordsOf("learner", attempt).at("/saved/0");
        assertThat(word.path("status").asString()).isEqualTo("NEEDS_MEANING");
        assertThat(word.path("needsCheck").asBoolean()).isFalse();
        assertThat(meanings(word)).containsExactly("thuỷ triều", "trôi");
        assertThat(rows("vocab_item")).isZero();
        var saved = choose("learner", word, "trôi", "verb").data();
        assertThat(saved.path("status").asString()).isEqualTo("READY");
        assertThat(saved.path("partOfSpeech").asString()).isEqualTo("verb");
        assertThat(saved.path("ipa").asString()).isEqualTo("/taɪd/");
    }

    @Test
    void aFullDeckTakesNoMoreAndOneThatWasDeletedComesBack() {
        explain("tide", "thuỷ triều");
        explain("harbour", null, null, "noun", "cảng", "verb", "che giấu");
        String test = published(TITLE);
        settled("learner", handedIn("learner", test, word("tide")));
        String deck = savedDeck("learner");
        jdbc.update(
                "INSERT INTO vocabulary.vocab_item (id, owner_id, deck_id, term, meaning_vi, source, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), owner_id, id, 'word ' || n, 'x', 'MANUAL', now(), now()"
                        + " FROM vocabulary.deck, generate_series(1, 499) n WHERE id = ?::uuid",
                deck);
        String attempt = handedIn("learner", test, word("harbour"));
        var words = settled("learner", attempt);
        assertThat(statuses(words)).containsExactly("harbour NEEDS_MEANING");
        assertThat(words.path("deckFull").asBoolean()).isTrue();
        assertThat(words.at("/saved/0/needsCheck").asBoolean()).as("no card").isFalse();
        assertThat(words.at("/saved/0/senses")).hasSize(2);
        var meaning = JSON.createObjectNode().put("meaningVi", "cảng");
        String path = "/saved-words/" + id(words.at("/saved/0"));
        assertThat(call("PUT", "learner", path, meaning).error()).isEqualTo("DECK_FULL");

        assertThat(call("DELETE", "learner", DECKS + "/" + deck, null).status()).isEqualTo(200);
        assertThat(call("PUT", "learner", path, meaning).status()).isEqualTo(200);
        assertThat(terms(opened("learner", savedDeck("learner")))).containsExactly("harbour");
    }

    @Test
    void theDeckOfSavedWordsDoesNotCountAsOneOfAHundred() {
        String test = published(TITLE);
        sharedFor(test, "tide", "thuỷ triều");
        jdbc.update(
                "INSERT INTO vocabulary.deck (id, owner_id, title, visibility, created_at, updated_at)"
                        + " SELECT gen_random_uuid(), ?::uuid, 'Deck ' || n, 'PRIVATE', now(), now() FROM generate_series(1, 99) n",
                userId("learner"));
        settled("learner", handedIn("learner", test, word("tide")));
        assertThat(savedDeck("learner")).isNotNull();
        created("learner", deck("The hundredth"));
        assertThat(call("POST", "learner", DECKS, deck("One more")).status()).isEqualTo(409);
    }

    @Test
    void anAttemptWithoutWordsAsksNothing() {
        String attempt = handedIn("learner", published(TITLE));
        job.run(UUID.fromString(attempt));
        job.run(UUID.randomUUID());
        assertThat(rows("saved_word")).isZero();
        var words = wordsOf("learner", attempt);
        assertThat(words.path("saved")).isEmpty();
        assertThat(words.path("decks")).isEmpty();
    }

    @Test
    void timeRunningOutKeepsTheWordsToo() {
        explain("tide", "thuỷ triều");
        String test = published(TITLE);
        var request = JSON.createObjectNode().put("testId", test).put("timeLimitSeconds", 600);
        request.putArray("sectionIds").add(section(test, PASSAGE_1));
        String attempt = id(call("POST", "learner", ATTEMPTS, request).data());
        var marks = JSON.createObjectNode();
        marks.set("words", JSON.valueToTree(List.of(word("tide"))));
        mark("learner", attempt, test, marks);
        jdbc.update(
                "UPDATE practice.attempt SET started_at = started_at - interval '1 hour' WHERE id = ?::uuid",
                attempt);
        call("GET", "learner", ATTEMPTS + "/" + attempt, null);
        handIn("learner", attempt);
        assertThat(statuses(settled("learner", attempt))).containsExactly("tide READY");
    }

    @Test
    void onlyMyOwnSubmittedAttemptHasWords() {
        String test = published(TITLE);
        String open = started("learner", test);
        assertThat(words("learner", open).error()).isEqualTo("ATTEMPT_NOT_SUBMITTED");
        handIn("learner", open);
        for (String user : OTHERS) {
            assertThat(words(user, open).status()).as(user).isEqualTo(404);
            assertThat(
                            call(
                                            "POST",
                                            user,
                                            ATTEMPTS + "/" + open + "/words",
                                            JSON.createObjectNode())
                                    .status())
                    .isEqualTo(404);
        }
        assertThat(words(null, open).status()).isEqualTo(401);
        assertThat(words("learner", unknownId()).status()).isEqualTo(404);
        assertThat(call("GET", null, "/reading-returns", null).status()).isEqualTo(401);
    }

    @Test
    void theDeckOfThePartComesWithPlacesAndWhatIKnow() {
        String test = published(TITLE);
        String waiting =
                id(
                        created(
                                "reviewer",
                                deck("Waiting", "Sailors", "x")
                                        .put("testId", test)
                                        .put("partCode", PASSAGE_1)));
        submit("reviewer", waiting);
        String attempt = handedIn("learner", test);
        assertThat(wordsOf("learner", attempt).path("decks")).as("not published").isEmpty();

        sharedFor(test, "fish", "câu cá");
        String shared =
                sharedFor(test, "tide", "thuỷ triều", "harbour wall", "tường", "ferry", "phà");
        var marks = JSON.createObjectNode();
        marks.set(
                "highlights",
                JSON.valueToTree(
                        List.of(
                                Map.of("start", 0, "end", 3, "color", "YELLOW", "note", "bí mật"),
                                Map.of("start", 5, "end", 9, "color", "YELLOW", "note", ""))));
        attempt = started("learner", test);
        mark("learner", attempt, test, marks);
        handIn("learner", attempt);
        created("learner", deck("Mine", "Tide", "t", "ferry", "p"));
        knows("learner", "Tide");

        var words = wordsOf("learner", attempt);
        assertThat(words.path("highlights").asInt()).isEqualTo(2);
        assertThat(words.path("notes").asInt()).isEqualTo(1);
        assertThat(words.toString()).doesNotContain("bí mật");
        assertThat(words.path("decks")).hasSize(1);
        var deck = words.at("/decks/0");
        assertThat(deck.path("deckId").asString()).as("the one published last").isEqualTo(shared);
        assertThat(deck.path("knownCount").asInt()).isEqualTo(1);
        assertThat(deck.path("itemCount").asInt()).isEqualTo(3);
        assertThat(deck.path("savedDeckId").isNull()).isTrue();
        var wall = word(deck, "harbour wall");
        assertThat(TEXT.substring(wall.path("start").asInt(), wall.path("end").asInt()))
                .isEqualTo("harbour wall");
        assertThat(wall.path("saved").asBoolean()).isFalse();
        assertThat(word(deck, "tide").path("known").asBoolean()).isTrue();
        assertThat(word(deck, "ferry").path("start").isNull()).isTrue();
        assertThat(word(deck, "ferry").path("saved").asBoolean()).isTrue();

        var added = add("learner", attempt, wall.path("cardId").asString());
        assertThat(word(added.at("/decks/0"), "harbour wall").path("saved").asBoolean()).isTrue();
        add("learner", attempt, wall.path("cardId").asString());
        assertThat(terms(opened("learner", savedDeck("learner")))).containsExactly("harbour wall");
        assertThat(
                        call(
                                        "POST",
                                        "learner",
                                        ATTEMPTS + "/" + attempt + "/words",
                                        JSON.createObjectNode().put("cardId", unknownId()))
                                .status())
                .isEqualTo(404);
    }

    private static JsonNode word(JsonNode deck, String term) {
        return deck.path("words")
                .valueStream()
                .filter(word -> word.path("term").asString().equals(term))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void wordsOfOldAttemptsAreAddedByHand() throws Exception {
        String test = published(TITLE);
        sharedFor(test, "tide", "thuỷ triều");
        String done = handedIn("learner", test, word("tide"), word("harbour"));
        settled("learner", done);
        String attempt = old(done);
        explain("harbour", null, null, "noun", "cảng", "verb", "che giấu");
        var words = wordsOf("learner", attempt);
        assertThat(statuses(words)).containsExactly("tide -", "harbour -");
        assertThat(words.at("/saved/0/status").isNull()).isTrue();

        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<JsonNode> click = () -> add("learner", attempt, null);
            for (var reply : pool.invokeAll(List.of(click, click)))
                assertThat(statuses(reply.get())).containsExactly("tide READY", "harbour READY");
        }
        assertThat(wordsOf("learner", attempt).at("/saved/1/needsCheck").asBoolean()).isTrue();
        assertThat(rows("saved_word")).isEqualTo(2);
    }

    @Test
    void aTestThatIsGoneStillGivesTheSavedWords() {
        String test = published(TITLE);
        String attempt = handedIn("learner", test, word("tide"));
        settled("learner", attempt);
        jdbc.update("UPDATE practice.attempt SET test_id = gen_random_uuid()");
        assertThat(statuses(wordsOf("learner", attempt))).containsExactly("tide NEEDS_MEANING");
        assertThat(call("GET", "learner", "/reading-returns", null).data()).isEmpty();
    }

    private JsonNode returns() {
        var reply = call("GET", "learner", "/reading-returns", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    @Test
    void knowingTheWordsBringsThePartBack() {
        String test = published(TITLE);
        String shared =
                sharedFor(test, "tide", "a", "harbour", "b", "wall", "c", "day", "d", "fish", "e");
        String attempt = handedIn("learner", test);
        created("learner", deck("Mine", "tide", "a", "harbour", "b", "wall", "c", "day", "d"));
        knows("learner", "tide", "harbour", "wall");
        jdbc.update("UPDATE practice.attempt SET submitted_at = now() - interval '8 days'");
        assertThat(returns()).as("three of five").isEmpty();
        knows("learner", "day");
        // A new version is the same reading.
        String next = revised(test, "Second edition");
        var one = returns().path(0);
        assertThat(one.path("testId").asString()).isEqualTo(next);
        assertThat(one.path("deckId").asString()).isEqualTo(shared);
        assertThat(one.path("knownCount").asInt()).isEqualTo(4);
        assertThat(one.path("itemCount").asInt()).isEqualTo(5);

        String again = started("learner", next);
        assertThat(returns()).as("in progress").isEmpty();
        handIn("learner", again);
        assertThat(returns()).as("done today").isEmpty();
        assertThat(attempt).isNotEqualTo(again);
    }

    /** The result next to the words says how it went the time before. */
    @Test
    void theResultHasTheScoreOfTheTimeBefore() {
        String test = published(TITLE);
        String first = handedIn("learner", test);
        handedIn("stranger", test);
        jdbc.update(
                "UPDATE practice.score_result SET raw_score = 3 WHERE attempt_id = ?::uuid", first);
        String next = revised(test, "Second edition");
        String second = handedIn("learner", next);
        var previous = result(second).path("previous");
        assertThat(previous).hasSize(1);
        assertThat(previous.at("/0/rawScore").asInt()).isEqualTo(3);
        assertThat(previous.at("/0/sectionId").asString()).isEqualTo(section(next, PASSAGE_1));
        assertThat(result(first).path("previous")).isEmpty();
        jdbc.update(
                "UPDATE practice.score_result SET max_score = 99 WHERE attempt_id = ?::uuid",
                first);
        assertThat(result(second).path("previous")).as("cannot be compared").isEmpty();
    }

    private JsonNode result(String attempt) {
        return call("GET", "learner", ATTEMPTS + "/" + attempt + "/result", null).data();
    }
}
