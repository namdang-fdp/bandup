package com.bandup.modules.practice.listening.policy;

import com.bandup.modules.practice.listening.dto.response.SoundToFixResponse;
import com.bandup.modules.practice.listening.entity.SpeechAssessment.Phoneme;
import com.bandup.modules.practice.listening.entity.SpeechAssessment.Word;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Chooses the one sound a Vietnamese learner should work on first. */
public final class SoundToFixPolicy {
    /** Azure writes the vowel of "see" without its length mark. */
    private static final Set<String> OFTEN_MISSED = Set.of("θ", "ð", "ʃ", "i", "iː", "ɪ");

    private static final String VOWELS = "aeiouyæɑɒɐʌəɚɛɜɝɪɔʊ";

    private record Candidate(SoundToFixResponse place, boolean oftenMissed, int score) {}

    private SoundToFixPolicy() {}

    /** Only sounds that were heard as another one. Equal ones go by their place. */
    public static Optional<SoundToFixResponse> choose(List<Word> words) {
        List<Candidate> candidates = new ArrayList<>();
        for (var word : words) {
            if (word.index() == null) continue;
            for (int i = 0; i < word.phonemes().size(); i++) {
                var sound = word.phonemes().get(i);
                if (sound.heard() == null) continue;
                candidates.add(
                        new Candidate(
                                new SoundToFixResponse(word.index(), i),
                                OFTEN_MISSED.contains(sound.ipa()) || ending(word.phonemes(), i),
                                sound.score()));
            }
        }
        return candidates.stream()
                .min(
                        Comparator.comparing((Candidate c) -> !c.oftenMissed())
                                .thenComparingInt(Candidate::score))
                .map(Candidate::place);
    }

    /** Consonants after the last vowel, which Vietnamese learners tend to drop. */
    private static boolean ending(List<Phoneme> sounds, int place) {
        return sounds.stream().skip(place).noneMatch(sound -> vowel(sound.ipa()));
    }

    private static boolean vowel(String ipa) {
        return ipa.chars().anyMatch(symbol -> VOWELS.indexOf(symbol) >= 0);
    }
}
