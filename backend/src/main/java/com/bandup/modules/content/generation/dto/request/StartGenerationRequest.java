package com.bandup.modules.content.generation.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.generation.enumType.TestLevel;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** One part of an exam for AI to write. */
public record StartGenerationRequest(
        @NotNull ExamCode examCode,
        @NotNull @Size(max = 60) @Schema(example = "READING_PASSAGE_1") String partCode,
        @NotBlank @Size(max = 200) @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*") String topic,
        @NotNull TestLevel level,
        @Size(max = 2)
                @Schema(
                        description =
                                "Published tests with this part, to learn the difficulty from. The server picks some when empty.")
                List<@NotNull UUID> sampleIds) {
    public StartGenerationRequest {
        topic = topic == null ? null : topic.strip();
        sampleIds = sampleIds == null ? List.of() : sampleIds.stream().distinct().toList();
    }
}
