package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.enumType.GradingRefusal;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Scores and everything the paper kept back. Only for a submitted attempt. */
public record AttemptResultResponse(
        UUID attemptId,
        UUID testId,
        ExamCode examCode,
        AttemptStatus status,
        Instant submittedAt,
        @Schema(
                        description =
                                "The test no longer exists. Sections hold only what the learner answered, and the paper is NOT_FOUND")
                boolean testRemoved,
        List<ScoreResponse> scores,
        @Schema(
                        description =
                                "What I had in these parts the time before. Only parts with the same total now as then")
                List<Previous> previous,
        @Schema(description = "Skills nobody graded yet") List<Skill> ungradedSkills,
        List<Section> sections) {

    @Schema(name = "PreviousScore")
    public record Previous(UUID sectionId, BigDecimal rawScore, Instant submittedAt) {}

    @Schema(name = "AttemptResultSection")
    public record Section(
            UUID sectionId,
            Skill skill,
            String partCode,
            @Schema(types = {"string", "null"}) String transcript,
            List<Group> groups) {}

    @Schema(name = "AttemptResultGroup")
    public record Group(
            UUID groupId,
            @Schema(types = {"string", "null"}) String transcript,
            List<Question> questions) {}

    @Schema(name = "AttemptResultQuestion")
    public record Question(
            UUID questionId,
            List<String> choices,
            @Schema(types = {"string", "null"}) String text,
            @Schema(
                            types = {"boolean", "null"},
                            description = "Null when it is not graded")
                    Boolean correct,
            @Schema(types = {"number", "null"}) BigDecimal points,
            @Schema(
                            types = {"number", "null"},
                            description = "Null when the test no longer exists")
                    BigDecimal maxPoints,
            @Schema(description = "Option keys, or every accepted spelling") List<String> answers,
            @Schema(types = {"string", "null"}) String explanationVi,
            @Schema(types = {"string", "null"}) String explanationEn,
            @Schema(
                            description =
                                    "The sentences of the passage that hold the answer. Empty when nobody knows")
                    List<Evidence> evidence,
            @Schema(
                            types = {"object", "null"},
                            description = "Null unless AI was asked to grade this essay")
                    GradingResponse grading,
            @Schema(
                            types = {"string", "null"},
                            description =
                                    "Why AI cannot grade this essay. Null when it can, and for other skills")
                    GradingRefusal gradingRefusal) {}

    @Schema(
            name = "AttemptEvidence",
            description = "From start up to and without end, in the text without its Markdown")
    public record Evidence(int start, int end) {}
}
