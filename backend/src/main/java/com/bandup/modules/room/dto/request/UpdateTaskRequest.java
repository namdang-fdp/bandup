package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record UpdateTaskRequest(
        @NotBlank @Size(max = 120) String title,
        @NotNull LocalDate day,
        boolean done,
        @Schema(description = "The room to show it to; left out, only the learner sees it")
                UUID roomId) {}
