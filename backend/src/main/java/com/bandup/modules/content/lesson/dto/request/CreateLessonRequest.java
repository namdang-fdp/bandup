package com.bandup.modules.content.lesson.dto.request;

import com.bandup.modules.content.lesson.enumType.LessonLevel;
import com.bandup.modules.content.lesson.enumType.LessonMediaKind;
import com.bandup.modules.content.lesson.enumType.LessonTopic;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateLessonRequest(
        @NotBlank @Size(max = 200) @Pattern(regexp = "[^\\x00\\p{Cs}]*") String title,
        @NotNull LessonTopic topic,
        @NotNull LessonLevel level,
        @NotBlank
                @Size(max = 200)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(example = "VOA Learning English")
                String sourceName,
        @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = "https://[^\\s\\x00\\p{Cs}]+")
                @Schema(description = "Where the original is")
                String sourceUrl,
        @NotNull @Schema(description = "The picture shows the words, so the player covers them")
                Boolean burnedInCaptions,
        @NotNull
                @Size(max = 20000)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(description = "May be empty until publishing")
                String transcript,
        @NotNull LessonMediaKind mediaKind,
        @NotBlank
                @Size(max = 200)
                @Schema(description = "The key of a finished upload; the file cannot change later")
                String mediaUploadKey,
        @Size(max = 200)
                @Schema(
                        types = {"string", "null"},
                        description = "The key of a finished POSTER upload")
                String posterUploadKey) {}
