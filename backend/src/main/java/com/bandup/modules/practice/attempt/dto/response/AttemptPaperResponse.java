package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.content.api.dto.TestPaper;

import java.util.UUID;

public record AttemptPaperResponse(UUID attemptId, TestPaper paper) {}
