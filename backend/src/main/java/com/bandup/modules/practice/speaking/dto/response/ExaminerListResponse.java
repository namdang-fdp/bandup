package com.bandup.modules.practice.speaking.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record ExaminerListResponse(
        @Schema(description = "Shared ones first, then mine") List<ExaminerResponse> examiners,
        List<String> voices,
        @Schema(description = "How many more I can make. 0 also when nobody can make any now")
                int left) {}
