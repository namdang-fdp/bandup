package com.bandup.modules.practice.listening.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.listening.dto.response.SoundToFixResponse;
import com.bandup.modules.practice.listening.entity.SpeechAssessment.Phoneme;
import com.bandup.modules.practice.listening.entity.SpeechAssessment.Word;
import com.bandup.modules.practice.listening.enumType.SpokenWordStatus;

import org.junit.jupiter.api.Test;

import java.util.List;

class SoundToFixPolicyTest {
    private static Word word(Integer index, Phoneme... phonemes) {
        return new Word(index, "x", SpokenWordStatus.MISPRONOUNCED, 50, 0, 1, List.of(phonemes));
    }

    private static Phoneme good(String ipa) {
        return new Phoneme(ipa, 95, null);
    }

    private static Phoneme bad(String ipa, int score) {
        return new Phoneme(ipa, score, "x");
    }

    private static SoundToFixResponse choose(Word... words) {
        return SoundToFixPolicy.choose(List.of(words)).orElse(null);
    }

    @Test
    void namesNothingWithoutAWrongSound() {
        assertThat(choose()).isNull();
        assertThat(choose(word(0, good("k"), new Phoneme("t", 5, null)))).isNull();
        // An extra word has no place in the sentence.
        assertThat(choose(word(null, bad("k", 1)))).isNull();
    }

    @Test
    void takesTheLowestOfEqualKinds() {
        assertThat(choose(word(0, bad("k", 9), good("æ")), word(1, bad("p", 4), good("æ"))))
                .isEqualTo(new SoundToFixResponse(1, 0));
        assertThat(choose(word(0, bad("k", 4), good("æ")), word(1, bad("p", 4), good("æ"))))
                .isEqualTo(new SoundToFixResponse(0, 0));
    }

    @Test
    void prefersWhatVietnameseLearnersOftenMiss() {
        var other = word(0, bad("k", 1), good("æ"), good("n"));
        for (String sound : List.of("θ", "ð", "ʃ", "i", "iː", "ɪ"))
            assertThat(choose(other, word(2, bad(sound, 19), good("æ"))))
                    .as(sound)
                    .isEqualTo(new SoundToFixResponse(2, 0));
        // Every consonant after the last vowel is an ending.
        assertThat(choose(other, word(3, good("k"), good("oʊ"), bad("s", 19), good("t"))))
                .isEqualTo(new SoundToFixResponse(3, 2));
        // A vowel at the end is not.
        assertThat(choose(other, word(3, good("ɡ"), bad("oʊ", 19))))
                .isEqualTo(new SoundToFixResponse(0, 0));
    }
}
