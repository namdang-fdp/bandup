package com.bandup.modules.practice.dictation.policy;

import com.bandup.modules.practice.dictation.enumType.WordStatus;
import com.bandup.modules.practice.policy.TextPolicy;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** Compares what was said with what was typed, word by word. */
public final class WordDiffPolicy {
    private WordDiffPolicy() {}

    @Schema(name = "DictationWord")
    public record Word(
            WordStatus status,
            @Schema(
                            types = {"string", "null"},
                            description = "Null for an extra word")
                    String expected,
            @Schema(
                            types = {"string", "null"},
                            description = "Null for a missing word")
                    String typed) {}

    /** Hyphens separate words, so well-known equals well known. */
    public static List<String> words(String text) {
        return Arrays.stream(text.split("[\\s\\p{Z}\\p{Pd}]+"))
                .filter(word -> !TextPolicy.normalize(word).isEmpty())
                .toList();
    }

    /** Keeps the longest common run of words; what differs between two of them is paired up. */
    public static List<Word> compare(String expected, String typed) {
        var said = words(expected);
        var heard = words(typed);
        var saidKeys = said.stream().map(TextPolicy::normalize).toList();
        var heardKeys = heard.stream().map(TextPolicy::normalize).toList();
        int[][] common = new int[said.size() + 1][heard.size() + 1];
        for (int i = said.size() - 1; i >= 0; i--)
            for (int j = heard.size() - 1; j >= 0; j--)
                common[i][j] =
                        saidKeys.get(i).equals(heardKeys.get(j))
                                ? common[i + 1][j + 1] + 1
                                : Math.max(common[i + 1][j], common[i][j + 1]);

        List<Word> result = new ArrayList<>();
        int i = 0;
        int j = 0;
        while (i < said.size() || j < heard.size()) {
            int fromSaid = i;
            int fromHeard = j;
            while (i < said.size()
                    && j < heard.size()
                    && !saidKeys.get(i).equals(heardKeys.get(j))) {
                if (common[i + 1][j] >= common[i][j + 1]) i++;
                else j++;
            }
            boolean match = i < said.size() && j < heard.size();
            if (!match) {
                i = said.size();
                j = heard.size();
            }
            gap(said.subList(fromSaid, i), heard.subList(fromHeard, j), result);
            if (match) result.add(new Word(WordStatus.CORRECT, said.get(i++), heard.get(j++)));
        }
        return result;
    }

    private static void gap(List<String> missing, List<String> extra, List<Word> result) {
        int pairs = Math.min(missing.size(), extra.size());
        for (int i = 0; i < pairs; i++)
            result.add(new Word(WordStatus.WRONG, missing.get(i), extra.get(i)));
        for (var word : missing.subList(pairs, missing.size()))
            result.add(new Word(WordStatus.MISSING, word, null));
        for (var word : extra.subList(pairs, extra.size()))
            result.add(new Word(WordStatus.EXTRA, null, word));
    }
}
