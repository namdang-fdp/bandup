package com.bandup.modules.practice.attempt.entity;

import com.bandup.modules.practice.attempt.enumType.MarkColor;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Places count in the text that PassagePolicy reads from the passage. Notes are private: never log
 * one, and show them to nobody but the learner.
 */
public record MarkContent(
        List<Highlight> highlights,
        String scratch,
        Map<UUID, List<String>> struck,
        List<Word> words) {
    public static final MarkContent EMPTY = new MarkContent(List.of(), "", Map.of(), List.of());

    public record Highlight(int start, int end, MarkColor color, String note) {}

    public record Word(String text, String sentence, int start) {}
}
