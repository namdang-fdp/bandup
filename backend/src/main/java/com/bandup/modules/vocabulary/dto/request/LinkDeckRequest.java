package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.media.Schema;

/** Both, or neither for a deck that belongs to no part. */
public record LinkDeckRequest(
        @Schema(types = {"string", "null"}) UUID testId,
        @Size(max = 50)
                @Schema(
                        types = {"string", "null"},
                        example = "READING_PASSAGE_1")
                String partCode) {
    @AssertTrue
    @JsonIgnore
    @Schema(hidden = true)
    public boolean isWhole() {
        return (testId == null) == (partCode == null);
    }
}
