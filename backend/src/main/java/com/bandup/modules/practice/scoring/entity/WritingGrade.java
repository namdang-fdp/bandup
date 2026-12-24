package com.bandup.modules.practice.scoring.entity;

import java.util.List;

/** What the AI service returns for one writing task. The total is ours to compute. */
public record WritingGrade(
        int promptVersion, List<GradingCriterion> criteria, GradingFeedback feedback) {}
