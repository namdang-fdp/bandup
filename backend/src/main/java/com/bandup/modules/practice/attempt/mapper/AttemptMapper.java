package com.bandup.modules.practice.attempt.mapper;

import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.practice.attempt.dto.response.AttemptFlagResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPartResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResultResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptSummaryResponse;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.policy.PassagePolicy.Span;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.enumType.GradingRefusal;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface AttemptMapper {
    AttemptResponse toResponse(Attempt attempt);

    AttemptResponse.Section toResponse(AttemptSection section);

    @Mapping(target = "choices", source = "answer")
    @Mapping(target = "text", source = "response.text")
    AttemptResponse.Answer toResponse(Answer answer);

    AttemptFlagResponse toResponse(FlagReceipt receipt);

    @Mapping(target = "testId", source = "openTestId")
    AttemptPartResponse toResponse(LatestPart part);

    @Mapping(target = "partCodes", source = "attempt.sections")
    AttemptSummaryResponse toSummary(Attempt attempt, String testTitle, List<ScoreResponse> scores);

    default String partCode(AttemptSection section) {
        return section.getPartCode();
    }

    @Mapping(target = "attemptId", source = "attempt.id")
    @Mapping(target = "sections", source = "graded")
    AttemptResultResponse toResult(
            Attempt attempt,
            List<ScoreResponse> scores,
            List<AttemptResultResponse.Previous> previous,
            List<Skill> ungradedSkills,
            List<AttemptResultResponse.Section> graded);

    @Mapping(target = "questionId", source = "key.id")
    @Mapping(target = "choices", source = "answer")
    @Mapping(target = "text", source = "answer.response.text")
    @Mapping(target = "points", source = "answer.pointsAwarded")
    @Mapping(target = "maxPoints", source = "key.points")
    @Mapping(target = "grading", source = "grading")
    @Mapping(target = "gradingRefusal", source = "refusal")
    AttemptResultResponse.Question toResult(
            TestKey.Question key,
            Answer answer,
            List<Span> evidence,
            GradingResponse grading,
            GradingRefusal refusal);

    @Mapping(target = "sections", source = "sections")
    AttemptReport toReport(
            Attempt attempt, List<AttemptSection> sections, List<ScoreResponse> scores);

    @Mapping(target = "id", source = "sectionId")
    @Mapping(target = "questions", source = "answers")
    AttemptReport.Section toReport(AttemptSection section);

    @Mapping(target = "id", source = "questionId")
    @Mapping(target = "answered", expression = "java(answer.getResponse() != null)")
    @Mapping(target = "points", source = "pointsAwarded")
    AttemptReport.Question toReport(Answer answer);

    default List<String> choices(Answer answer) {
        return answer.getResponse() == null ? List.of() : answer.getResponse().choices();
    }
}
