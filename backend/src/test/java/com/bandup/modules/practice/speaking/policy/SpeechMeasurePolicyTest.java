package com.bandup.modules.practice.speaking.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpokenPhrase;
import com.bandup.modules.practice.speaking.entity.SpokenPhrase.Word;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.IntStream;

class SpeechMeasurePolicyTest {
    private static Word word(String text, int at, Double accuracy) {
        return new Word(text, at, 400, accuracy, null);
    }

    private static SpeakingAnswer answer(Word... words) {
        var answer = new SpeakingAnswer();
        answer.setPhrases(
                words.length == 0
                        ? List.of()
                        : List.of(new SpokenPhrase("text", 0, 0, null, null, List.of(words))));
        return answer;
    }

    @Test
    void countsWordsPausesAndFillers() {
        var measures =
                SpeechMeasurePolicy.measure(
                        List.of(
                                answer(
                                        word("Um,", 5000, 90.0),
                                        word("I", 5500, 100.0),
                                        // 1.1 seconds of silence before it.
                                        word("think", 7000, 50.0),
                                        word("uh", 7500, null)),
                                answer(),
                                answer(
                                        word("Yes", 0, 80.0),
                                        word("sir", 1400, 40.0),
                                        word("a", 1900, 10.0))));
        assertThat(measures.words()).isEqualTo(7);
        assertThat(measures.fillers()).isEqualTo(2);
        // Exactly one second between Yes and sir is no long pause, and neither is the start.
        assertThat(measures.longPauses()).isEqualTo(1);
        // 2.9 and 2.3 seconds of speech; the wait before the first word does not count.
        assertThat(measures.wordsPerMinute()).isEqualTo(81);
        assertThat(measures.accuracy()).isCloseTo(61.667, within(0.001));
        assertThat(measures.weakWords()).containsExactly("sir", "think");
    }

    @Test
    void silenceHasNoMeasures() {
        var unheard = new SpeakingAnswer();
        assertThat(SpeechMeasurePolicy.measure(List.of(answer(), unheard)))
                .isEqualTo(new SpeechMeasurePolicy.Measures(0, 0, 0, 0, null, List.of()));
    }

    @Test
    void weakWordsAreFewAndEachOnce() {
        var words =
                IntStream.range(0, 40)
                        .mapToObj(i -> word("word" + i % 20, i * 500, 10.0 + i))
                        .toArray(Word[]::new);
        var weak = SpeechMeasurePolicy.measure(List.of(answer(words))).weakWords();
        assertThat(weak).hasSize(12).doesNotHaveDuplicates().startsWith("word0", "word1");
    }
}
