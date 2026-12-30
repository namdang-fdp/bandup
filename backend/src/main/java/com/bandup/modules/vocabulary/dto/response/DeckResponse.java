package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DeckResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        @Schema(types = {"string", "null"}) DeckTopic topic,
        @Schema(
                        types = {"string", "null"},
                        description = "The book and part the words come from")
                String source,
        @Schema(
                        types = {"object", "null"},
                        description = "The part of a test the words come from")
                DeckReadingResponse reading,
        @Schema(description = "PUBLIC: everybody can read and copy what was approved")
                DeckVisibility visibility,
        @Schema(description = "A copy of it waits for a reviewer") boolean inReview,
        Instant createdAt,
        @Schema(
                        types = {"integer", "null"},
                        description = "My fastest matching game; null before the first")
                Integer matchBestMs,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl,
        @Schema(description = "In the order they were added") List<VocabItemResponse> items) {}
