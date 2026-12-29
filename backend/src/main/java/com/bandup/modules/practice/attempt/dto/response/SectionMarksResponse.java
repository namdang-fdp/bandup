package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.practice.attempt.enumType.MarkColor;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What the learner marked in one part. It never tells whether anything is right. */
public record SectionMarksResponse(
        UUID sectionId,
        @Schema(description = "Send it back with the next save. 0 when nothing was saved")
                int revision,
        List<Highlight> highlights,
        String scratch,
        Map<UUID, List<String>> struck,
        List<Word> words) {

    @Schema(name = "Highlight")
    public record Highlight(int start, int end, MarkColor color, String note) {}

    @Schema(name = "MarkedWord")
    public record Word(String text, String sentence, int start) {}
}
