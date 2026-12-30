package com.bandup.modules.practice.speaking.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.dto.request.RoomAnswerRequest;
import com.bandup.modules.practice.speaking.dto.response.ExaminerResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerUploadResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSummaryResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTriesResponse;
import com.bandup.modules.practice.speaking.dto.response.SpeakingTryUploadResponse;
import com.bandup.modules.practice.speaking.entity.AnswerFeedback;
import com.bandup.modules.practice.speaking.entity.Examiner;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingGrading;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.entity.SpeakingTry;
import com.bandup.modules.practice.speaking.entity.SpokenPhrase;
import com.bandup.modules.practice.speaking.policy.SpeechMeasurePolicy;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.NullValueMappingStrategy;

import java.math.BigDecimal;
import java.util.List;

@Mapper(
        componentModel = "spring",
        nullValueIterableMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface SpeakingMapper {
    @Mapping(target = "id", source = "session.id")
    @Mapping(target = "status", source = "session.status")
    @Mapping(target = "answers", source = "given")
    @Mapping(target = "createdAt", source = "session.createdAt")
    @Mapping(target = "examiner", source = "face")
    @Mapping(target = "voice", source = "session.voice")
    @Mapping(target = "room", source = "session.room")
    SpeakingSessionResponse toResponse(
            SpeakingSession session,
            String testTitle,
            List<String> partCodes,
            boolean complete,
            ExaminerResponse face,
            List<SpeakingSessionResponse.Answer> given,
            SpeechMeasurePolicy.Measures measures,
            SpeakingSessionResponse.Grading grading);

    @Mapping(target = "turn", source = "answer.turn")
    @Mapping(target = "seconds", source = "answer.seconds")
    SpeakingSessionResponse.Answer toResponse(
            SpeakingAnswer answer,
            String recordingUrl,
            int answerSeconds,
            SpeechMeasurePolicy.Measures measures,
            AnswerFeedback feedback);

    @Mapping(
            target = "better",
            expression = "java(feedback.better().isBlank() ? null : feedback.better())")
    SpeakingSessionResponse.AnswerFeedback toResponse(AnswerFeedback feedback);

    @Mapping(target = "turn", source = "item.answer.turn")
    SpeakingTriesResponse.Try toResponse(
            SpeakingTry item, SpeechMeasurePolicy.Measures measures, String recordingUrl);

    SpeakingTryUploadResponse toTryUpload(ObjectStorage.Upload upload);

    /** Null is not silence: nobody could tell. */
    default List<SpeakingSessionResponse.Phrase> toPhrases(List<SpokenPhrase> phrases) {
        return phrases == null ? null : phrases.stream().map(this::toResponse).toList();
    }

    SpeakingSessionResponse.Phrase toResponse(SpokenPhrase phrase);

    @Mapping(target = "score", source = "grading.overallScore")
    @Mapping(target = "criteria", source = "grading.criteria")
    @Mapping(target = "answers", source = "feedbackStatus")
    SpeakingSessionResponse.Grading toResponse(
            SpeakingGrading grading,
            BigDecimal maxScore,
            GradingStatus feedbackStatus,
            boolean readAloud);

    @Mapping(target = "id", source = "session.id")
    @Mapping(target = "status", source = "session.status")
    @Mapping(target = "parts", expression = "java(session.getSectionIds().size())")
    @Mapping(target = "grading", source = "grading.status")
    @Mapping(target = "score", source = "grading.overallScore")
    @Mapping(target = "createdAt", source = "session.createdAt")
    SpeakingSummaryResponse toSummary(
            SpeakingSession session,
            String testTitle,
            SpeakingGrading grading,
            BigDecimal maxScore);

    ExaminerResponse toResponse(
            Examiner examiner, boolean mine, String modelUrl, String portraitUrl);

    ExaminerUploadResponse toResponse(ObjectStorage.Upload upload);

    default List<SpokenPhrase> toEntities(List<RoomAnswerRequest.Phrase> phrases) {
        return phrases == null ? null : phrases.stream().map(this::toEntity).toList();
    }

    SpokenPhrase toEntity(RoomAnswerRequest.Phrase phrase);
}
