package com.bandup.modules.practice.mockexam.mapper;

import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResultResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamSpeakingResponse;
import com.bandup.modules.practice.mockexam.entity.MockExamRun;
import com.bandup.modules.practice.mockexam.enumType.MockExamStage;
import com.bandup.modules.practice.scoring.dto.response.OverallScoreResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.time.Instant;
import java.util.List;

@Mapper(componentModel = "spring")
public interface MockExamMapper {
    @Mapping(target = "id", source = "attempt.id")
    @Mapping(target = "skill", source = "run.currentSkill")
    @Mapping(target = "startsAt", source = "run.sectionStartedAt")
    @Mapping(target = "deadlineAt", source = "run.sectionDeadlineAt")
    @Mapping(target = "sections", source = "saved")
    MockExamResponse toResponse(
            Attempt attempt,
            MockExamRun run,
            String testTitle,
            MockExamStage stage,
            Instant serverNow,
            List<AttemptResponse.Section> saved,
            MockExamSpeakingResponse speaking);

    MockExamResultResponse toResult(
            Attempt attempt,
            String testTitle,
            boolean takenBefore,
            List<ScoreResponse> scores,
            List<Skill> missing,
            OverallScoreResponse overall,
            MockExamSpeakingResponse speaking);
}
