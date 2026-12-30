package com.bandup.modules.practice.speaking.dto.response;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.enumType.EndReason;
import com.bandup.modules.practice.speaking.enumType.SpeakingCriterion;
import com.bandup.modules.practice.speaking.enumType.SpeakingMode;
import com.bandup.modules.practice.speaking.enumType.SpeakingRoom;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SpeakingSessionResponse(
        UUID id,
        UUID testId,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the test no longer exists")
                String testTitle,
        ExamCode examCode,
        SpeakingMode mode,
        @Schema(description = "In the order they are asked") List<String> partCodes,
        @Schema(description = "All speaking parts of the test are in it") boolean complete,
        SpeakingStatus status,
        @Schema(types = {"string", "null"}) EndReason endReason,
        int maxSeconds,
        @Schema(types = {"integer", "null"}) Integer seconds,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant endedAt,
        @Schema(
                        types = {"object", "null"},
                        description = "Null for a room without a face")
                ExaminerResponse examiner,
        String voice,
        SpeakingRoom room,
        List<Answer> answers,
        @Schema(
                        types = {"object", "null"},
                        description = "Null while nothing counts yet")
                Measures measures,
        @Schema(
                        types = {"object", "null"},
                        description = "Null when nothing was said")
                Grading grading) {

    @Schema(name = "SpeakingAnswer")
    public record Answer(
            int turn,
            String partCode,
            String question,
            @Schema(description = "The examiner asked it because of the answer before")
                    boolean followUp,
            BigDecimal seconds,
            @Schema(
                            types = {"array", "null"},
                            description = "Empty: silence. Null: it could not be understood")
                    List<Phrase> phrases,
            @Schema(
                            types = {"string", "null"},
                            description = "Signed; works for one hour. Null once it is deleted")
                    String recordingUrl,
            @Schema(types = {"string", "null"}) Instant recordingExpiresAt,
            @Schema(description = "How long an answer to this question may take") int answerSeconds,
            @Schema(
                            types = {"object", "null"},
                            description = "Null when it could not be understood")
                    Measures measures,
            @Schema(
                            types = {"object", "null"},
                            description = "Null when there is none")
                    AnswerFeedback feedback) {}

    @Schema(name = "SpeakingAnswerFeedback", description = "Without a score of its own")
    public record AnswerFeedback(
            @Schema(description = "Why this level. Empty for silence") List<Reason> reasons,
            @Schema(description = "What to do to reach the next level") List<String> next,
            List<GradingResponse.Correction> corrections,
            @Schema(
                            types = {"string", "null"},
                            description =
                                    "The same ideas about one level better. Null when there was nothing to build on")
                    String better) {}

    @Schema(name = "SpeakingReason")
    public record Reason(
            @Schema(description = "An exact piece of the answer") String quote, String comment) {}

    @Schema(name = "SpokenPhrase")
    public record Phrase(String text, int offsetMs, int durationMs, List<Word> words) {}

    @Schema(name = "SpeakingWord")
    public record Word(
            String text,
            int offsetMs,
            int durationMs,
            @Schema(
                            types = {"number", "null"},
                            description = "0 to 100")
                    Double accuracy) {}

    @Schema(name = "SpeakingMeasures")
    public record Measures(
            int words,
            int wordsPerMinute,
            @Schema(description = "Silences of more than a second inside answers") int longPauses,
            int fillers,
            @Schema(description = "The least clear first") List<String> weakWords) {}

    @Schema(name = "SpeakingGrading", description = "Scores are estimates")
    public record Grading(
            @Schema(description = "FAILED can be asked for again, for free") GradingStatus status,
            @Schema(
                            types = {"number", "null"},
                            description = "The mean of the criteria, null until SUCCEEDED")
                    BigDecimal score,
            @Schema(description = "10 for VSTEP, 9 for IELTS") BigDecimal maxScore,
            @Schema(description = "Empty until SUCCEEDED") List<Criterion> criteria,
            @Schema(
                            types = {"object", "null"},
                            description = "Null until SUCCEEDED")
                    GradingResponse.Feedback feedback,
            @Schema(
                            types = {"string", "null"},
                            description =
                                    "The feedback on single answers. Null for sessions graded before there was any. FAILED means that some is missing and can be asked for again, for free")
                    GradingStatus answers,
            @Schema(
                            types = {"integer", "null"},
                            description = "The turn of the answer to look at first")
                    Integer weakestTurn,
            @Schema(description = "Better versions can be read aloud") boolean readAloud) {}

    @Schema(name = "SpeakingCriterionScore")
    public record Criterion(SpeakingCriterion code, BigDecimal score, String comment) {}
}
