package com.bandup.modules.content.lesson.dto.request;

import com.bandup.modules.content.lesson.enumType.LessonStatus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the admin list. */
public record ListLessonsRequest(
        LessonStatus status,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListLessonsRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
