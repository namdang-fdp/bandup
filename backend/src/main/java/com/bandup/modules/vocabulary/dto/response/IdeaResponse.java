package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaLevel;
import com.bandup.modules.vocabulary.enumType.IdeaMark;
import com.bandup.modules.vocabulary.enumType.IdeaStatus;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record IdeaResponse(
        UUID id,
        IdeaStatus status,
        Prompt question,
        IdeaLevel targetLevel,
        @Schema(description = "One level up", example = "C1") String upgradeLevel,
        String answer,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until FEEDBACK_READY")
                Feedback feedback,
        @Schema(description = "What was written in Vietnamese, in the order of the answer")
                List<MissingTermResponse> terms,
        @Schema(description = "Words missed in earlier answers that are in this one")
                List<String> reused) {
    @Schema(name = "IdeaPrompt")
    public record Prompt(
            UUID id, IdeaTopic topic, IdeaKind kind, String promptEn, String promptVi) {}

    @Schema(name = "IdeaFeedback", description = "Plain text, never Markdown or HTML")
    public record Feedback(
            String praise,
            @Schema(description = "In order they are the whole answer") List<Segment> segments,
            @Schema(description = "At the target level") Version sample,
            @Schema(description = "One level up") Version upgrade) {}

    @Schema(name = "IdeaSegment")
    public record Segment(
            String text,
            @Schema(
                            types = {"string", "null"},
                            description = "GAP was written in Vietnamese; null for plain text")
                    IdeaMark kind,
            @Schema(
                            types = {"string", "null"},
                            description = "Only for FIX and GAP")
                    String replacement,
            @Schema(
                            types = {"string", "null"},
                            description = "Why; only for FIX and GAP")
                    String note) {}

    @Schema(name = "IdeaVersion")
    public record Version(
            @Schema(description = "English") String text,
            @Schema(description = "Vietnamese") String translation,
            String note) {}
}
