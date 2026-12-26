package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SaveExaminerRequest(
        @NotBlank @Size(max = 60) @Pattern(regexp = "\\P{Cntrl}*") String name,
        @NotBlank @Size(max = 60) @Schema(example = "en-US-JennyNeural") String voice) {
    public SaveExaminerRequest {
        name = name == null ? null : name.strip();
    }
}
