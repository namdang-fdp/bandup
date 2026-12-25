package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaStatus;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record IdeaOverviewResponse(
        @Schema(description = "False while AI feedback is turned off") boolean available,
        @Schema(description = "Answers that can still get feedback today") int leftToday,
        List<Question> questions) {
    @Schema(name = "IdeaQuestion")
    public record Question(
            UUID id,
            IdeaTopic topic,
            IdeaKind kind,
            String promptEn,
            String promptVi,
            @Schema(
                            types = {"object", "null"},
                            description = "My newest answer; null before the first")
                    Latest latest) {}

    @Schema(name = "IdeaLatest")
    public record Latest(UUID id, IdeaStatus status, Instant createdAt, int missingCount) {}
}
