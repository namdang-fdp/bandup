package com.bandup.modules.practice.speaking.dto.request;

import com.bandup.modules.practice.speaking.enumType.SpeakingMode;
import com.bandup.modules.practice.speaking.enumType.SpeakingRoom;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.hibernate.validator.constraints.UniqueElements;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record StartSpeakingRequest(
        @NotNull UUID testId,
        @Size(max = 5)
                @UniqueElements
                @Schema(
                        types = {"array", "null"},
                        description = "Speaking parts of the test. All of them when left out")
                List<@NotNull UUID> sectionIds,
        @NotNull SpeakingMode mode,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "A shared examiner or one of mine. Without one the room has no face")
                UUID examinerId,
        @Size(max = 60)
                @Schema(
                        types = {"string", "null"},
                        description = "One of the voices. The one of the examiner when left out")
                String voice,
        @Schema(
                        types = {"string", "null"},
                        description = "EXAM when left out")
                SpeakingRoom room) {}
