package com.bandup.modules.practice.mockexam.dto.request;

import com.bandup.modules.practice.speaking.enumType.SpeakingRoom;

import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** How the room looks and sounds. The questions and the times are those of the exam. */
@Schema(name = "OpenExamSpeakingRequest")
public record OpenSpeakingRequest(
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
