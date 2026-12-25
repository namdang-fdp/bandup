package com.bandup.modules.content.lesson.dto.request;

import com.bandup.modules.content.lesson.enumType.LessonFileKind;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateLessonUploadRequest(
        @NotNull LessonFileKind kind,
        @NotBlank
                @Size(max = 100)
                @Schema(
                        description =
                                "VIDEO: video/mp4, up to 100 MB. AUDIO: audio/mpeg or audio/mp4, up to 50 MB. POSTER: image/png, image/jpeg or image/webp, up to 5 MB.",
                        example = "video/mp4")
                String contentType) {}
