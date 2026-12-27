package com.bandup.modules.practice.mockexam.dto.response;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What a learner should know before the clock starts. */
public record MockExamLobbyResponse(
        UUID testId,
        String testTitle,
        ExamCode examCode,
        List<Paper> papers,
        int breakSeconds,
        int speakingWindowSeconds,
        boolean takenBefore) {

    /** One skill. The time of speaking is about what the examiner needs. */
    @Schema(name = "MockExamPaper")
    public record Paper(Skill skill, int seconds, int parts, int questions) {}
}
