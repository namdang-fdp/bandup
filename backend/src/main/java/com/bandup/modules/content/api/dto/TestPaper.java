package com.bandup.modules.content.api.dto;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The questions as a learner may see them. It is a separate type on purpose: answers, explanations,
 * transcripts and sources must have no field here. That AI wrote the test is no secret.
 */
public record TestPaper(
        UUID id,
        ExamCode examCode,
        TestKind kind,
        String title,
        @Schema(types = {"string", "null"}) String description,
        Integer durationSeconds,
        @Schema(description = "Written by AI, then checked by a person") boolean aiGenerated,
        List<Section> sections) {

    @Schema(name = "TestPaperSection")
    public record Section(
            UUID id,
            Skill skill,
            String partCode,
            @Schema(types = {"string", "null"}) String title,
            @Schema(types = {"string", "null"}) String instructions,
            @Schema(types = {"integer", "null"}) Integer durationSeconds,
            @Schema(types = {"string", "null"}) String passage,
            List<Media> media,
            List<Group> groups) {}

    @Schema(name = "TestPaperGroup")
    public record Group(
            UUID id,
            QuestionType questionType,
            @Schema(types = {"string", "null"}) String instructions,
            @Schema(types = {"string", "null"}) String text,
            List<Option> options,
            List<Media> media,
            List<Question> questions) {}

    @Schema(name = "TestPaperQuestion")
    public record Question(
            UUID id,
            int number,
            BigDecimal points,
            @Schema(types = {"string", "null"}) String text,
            List<Option> options,
            List<Media> media) {}

    @Schema(name = "TestPaperOption")
    public record Option(String key, @Schema(types = {"string", "null"}) String text) {}

    @Schema(name = "TestPaperMedia")
    public record Media(
            UUID id,
            MediaKind kind,
            String mimeType,
            @Schema(description = "Signed; works for one hour") String url) {}
}
