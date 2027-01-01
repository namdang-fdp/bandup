package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.enumType.TestTopic;
import com.bandup.modules.content.catalog.policy.ExamPolicy.Problem;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Everything about a test, answers included: for its author and reviewers only. */
public record TestDraftResponse(
        UUID id,
        ExamCode examCode,
        TestKind kind,
        String title,
        @Schema(types = {"string", "null"}) String description,
        @Schema(types = {"integer", "null"}) Integer durationSeconds,
        TestStatus status,
        @Schema(description = "Send it back with the next save") int editVersion,
        SourceType sourceType,
        @Schema(types = {"string", "null"}) String sourceRef,
        @Schema(types = {"string", "null"}) TestTopic topic,
        @Schema(types = {"string", "null"}) String book,
        @Schema(types = {"integer", "null"}) Integer bookTest,
        @Schema(types = {"string", "null"}) TestDifficulty difficulty,
        @Schema(types = {"string", "null"}) UUID derivedFromTestId,
        UUID createdBy,
        @Schema(types = {"string", "null"}) String createdByName,
        @Schema(types = {"string", "null"}) Instant publishedAt,
        @Schema(description = "What still blocks publishing") List<Problem> problems,
        List<Section> sections) {

    @Schema(name = "TestDraftSection")
    public record Section(
            UUID id,
            Skill skill,
            String partCode,
            @Schema(types = {"string", "null"}) String title,
            @Schema(types = {"string", "null"}) String instructions,
            @Schema(types = {"integer", "null"}) Integer durationSeconds,
            SectionContent content,
            List<Media> media,
            List<Group> groups) {}

    @Schema(name = "TestDraftSectionContent")
    public record SectionContent(
            @Schema(types = {"string", "null"}) String passage,
            @Schema(types = {"string", "null"}) String transcript) {}

    @Schema(name = "TestDraftGroup")
    public record Group(
            UUID id,
            QuestionType questionType,
            @Schema(types = {"string", "null"}) String instructions,
            GroupContent content,
            List<Media> media,
            List<Question> questions) {}

    @Schema(name = "TestDraftGroupContent")
    public record GroupContent(
            @Schema(types = {"string", "null"}) String text,
            List<Option> options,
            @Schema(types = {"string", "null"}) String transcript) {}

    @Schema(name = "TestDraftQuestion")
    public record Question(
            UUID id,
            int number,
            BigDecimal points,
            Prompt prompt,
            List<String> answers,
            Explanation explanation,
            List<Media> media) {}

    @Schema(name = "TestDraftPrompt")
    public record Prompt(@Schema(types = {"string", "null"}) String text, List<Option> options) {}

    @Schema(name = "TestDraftOption")
    public record Option(String key, @Schema(types = {"string", "null"}) String text) {}

    @Schema(name = "TestDraftExplanation")
    public record Explanation(
            @Schema(types = {"string", "null"}) String vi,
            @Schema(types = {"string", "null"}) String en) {}

    @Schema(name = "TestDraftMedia")
    public record Media(
            UUID id,
            MediaKind kind,
            String mimeType,
            @Schema(description = "Signed; works for one hour") String url) {}
}
