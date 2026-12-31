package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.ReviewActivity;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.enumType.ReviewRating;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Answers in the order they were given. */
public record ReviewItemsRequest(@NotEmpty @Size(max = 100) List<@NotNull @Valid Review> reviews) {
    @Schema(name = "ReviewRequest")
    public record Review(
            @NotNull
                    @Schema(
                            description =
                                    "Made by the client, new for every answer. Sending an answer again with the same id does not count it again")
                    UUID answerId,
            @NotNull UUID itemId,
            @NotNull ReviewDirection direction,
            @NotNull ReviewActivity activity,
            @NotNull @Schema(description = "AGAIN is a wrong answer, the others are right ones")
                    ReviewRating rating,
            @Schema(
                            description =
                                    "The word was read aloud and written down; only for TYPING from VI_EN, and never EASY. No if missing")
                    Boolean heard,
            @Size(max = 200)
                    @Pattern(regexp = VocabItemRequest.TEXT)
                    @Schema(
                            description =
                                    "What was typed, right or wrong; only for TYPING and CLOZE")
                    String typedAnswer,
            @Schema(
                            description =
                                    "The card of this deck that was picked instead; only for a wrong CHOICE")
                    UUID confusedItemId,
            @PositiveOrZero @Schema(description = "Time the answer took") Integer durationMs,
            @Schema(
                            description =
                                    "When the answer was given; now if missing. Moved between the creation of the card and now, so a wrong clock never loses an answer")
                    Instant answeredAt) {
        public boolean wasHeard() {
            return Boolean.TRUE.equals(heard);
        }
    }
}
