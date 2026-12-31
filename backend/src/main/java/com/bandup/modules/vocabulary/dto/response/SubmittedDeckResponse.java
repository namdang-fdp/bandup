package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckShelf;
import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What waits for a decision, else what learners see or saw. Never what the owner did since. */
public record SubmittedDeckResponse(
        UUID id,
        @Schema(description = "Send it back when you decide") UUID submissionId,
        SubmissionStatus status,
        @Schema(description = "Learners see a copy now, maybe an older one") boolean shared,
        String title,
        @Schema(types = {"string", "null"}) String description,
        @Schema(types = {"string", "null"}) DeckKind kind,
        @Schema(types = {"string", "null"}) DeckTopic topic,
        @Schema(
                        types = {"string", "null"},
                        description = "Its place in the library; null when it has none")
                DeckShelf shelf,
        @Schema(
                        types = {"string", "null"},
                        description = "Where the words come from")
                String source,
        @Schema(
                        types = {"string", "null"},
                        description = "The test the words come from. Null when no part is linked")
                UUID testId,
        @Schema(types = {"string", "null"}) String testTitle,
        @Schema(types = {"string", "null"}) String partCode,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl,
        @Schema(types = {"string", "null"}) String ownerName,
        @Schema(description = "You made it") boolean own,
        Instant submittedAt,
        @Schema(description = "Shared decks with more than half of these words") List<Copy> copies,
        List<SharedDeckResponse.Card> items,
        @Schema(description = "Every step, oldest first") List<DeckReviewResponse> history) {
    @Schema(name = "SubmittedDeckCopy")
    public record Copy(UUID deckId, String title, long same, long total) {}
}
