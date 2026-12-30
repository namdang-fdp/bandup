package com.bandup.modules.practice.speaking.policy;

import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpokenPhrase;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** What can be counted about a session, so that no language model has to guess it. */
public final class SpeechMeasurePolicy {
    /**
     * @param accuracy the mean over all words, 0 to 100. Null when nothing was scored
     * @param weakWords the least clear words, each once. Nobody has to practise "a"
     */
    public record Measures(
            int words,
            int wordsPerMinute,
            int longPauses,
            int fillers,
            Double accuracy,
            List<String> weakWords) {}

    static final int LONG_PAUSE_MS = 1000;
    private static final double WEAK = 60;
    private static final int MAX_WEAK_WORDS = 12;

    private static final Set<String> FILLERS =
            Set.of("um", "umm", "uh", "uhm", "er", "erm", "ah", "hmm", "mm", "mmm");

    private SpeechMeasurePolicy() {}

    public static Measures measure(Collection<SpeakingAnswer> answers) {
        return count(answers.stream().map(SpeechMeasurePolicy::words).toList());
    }

    /** One answer alone. */
    public static Measures measure(List<SpokenPhrase> phrases) {
        return count(List.of(words(phrases)));
    }

    private static Measures count(List<List<SpokenPhrase.Word>> answers) {
        int count = 0, pauses = 0, fillers = 0;
        long spokenMs = 0;
        for (var words : answers) {
            if (words.isEmpty()) continue;
            count += words.size();
            var last = words.getLast();
            spokenMs += last.offsetMs() + last.durationMs() - words.getFirst().offsetMs();
            for (int i = 0; i < words.size(); i++) {
                if (FILLERS.contains(bare(words.get(i).text()))) fillers++;
                if (i > 0 && gap(words.get(i - 1), words.get(i)) > LONG_PAUSE_MS) pauses++;
            }
        }
        var all = answers.stream().flatMap(List::stream).toList();
        var scored = all.stream().filter(word -> word.accuracy() != null).toList();
        return new Measures(
                count,
                spokenMs < 1000 ? 0 : Math.round(count * 60_000f / spokenMs),
                pauses,
                fillers,
                scored.isEmpty()
                        ? null
                        : scored.stream()
                                .mapToDouble(SpokenPhrase.Word::accuracy)
                                .average()
                                .orElseThrow(),
                weak(scored));
    }

    private static List<String> weak(List<SpokenPhrase.Word> scored) {
        return scored.stream()
                .filter(word -> word.accuracy() < WEAK && bare(word.text()).length() > 2)
                .sorted(Comparator.comparing(SpokenPhrase.Word::accuracy))
                .map(word -> bare(word.text()))
                .distinct()
                .limit(MAX_WEAK_WORDS)
                .toList();
    }

    private static List<SpokenPhrase.Word> words(SpeakingAnswer answer) {
        return answer.spoken() ? words(answer.getPhrases()) : List.of();
    }

    private static List<SpokenPhrase.Word> words(List<SpokenPhrase> phrases) {
        return phrases.stream().flatMap(phrase -> phrase.words().stream()).toList();
    }

    private static int gap(SpokenPhrase.Word before, SpokenPhrase.Word after) {
        return after.offsetMs() - before.offsetMs() - before.durationMs();
    }

    private static String bare(String word) {
        return word.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}']", "");
    }
}
