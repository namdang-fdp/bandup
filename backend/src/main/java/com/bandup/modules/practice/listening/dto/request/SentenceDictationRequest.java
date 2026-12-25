package com.bandup.modules.practice.listening.dto.request;

import com.bandup.modules.practice.listening.enumType.Difficulty;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record SentenceDictationRequest(
        @NotNull Difficulty difficulty,
        @NotNull
                @Size(min = 1, max = 300)
                @Schema(
                        description =
                                "One entry per word of the sentence, empty when nothing was typed. Entries of given words are ignored.")
                List<@NotNull @Size(max = 100) @Pattern(regexp = "[^\\x00\\p{Cs}]*") String> words,
        @NotNull
                @Size(max = 300)
                @Schema(description = "Positions of the words the learner had shown; first is 0")
                List<@NotNull @Min(0) Integer> revealed) {}
