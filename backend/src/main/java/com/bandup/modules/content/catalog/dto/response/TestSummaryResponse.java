package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record TestSummaryResponse(
        UUID id,
        ExamCode examCode,
        TestKind kind,
        String title,
        Integer durationSeconds,
        List<Skill> skills,
        Instant publishedAt) {}
