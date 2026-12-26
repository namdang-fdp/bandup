package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateExaminerRequest(
        @NotBlank @Size(max = 60) @Pattern(regexp = "\\P{Cntrl}*") String name,
        @NotBlank @Size(max = 60) @Schema(example = "en-US-JennyNeural") String voice,
        @NotBlank @Size(max = 200) @Schema(description = "The key of a finished upload")
                String uploadKey) {
    public CreateExaminerRequest {
        name = name == null ? null : name.strip();
    }
}
