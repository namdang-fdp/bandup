package com.bandup.modules.analytics.mapper;

import com.bandup.modules.analytics.dto.request.RecordEventsRequest;
import com.bandup.modules.analytics.dto.response.AttemptAnalysisResponse;
import com.bandup.modules.analytics.entity.AttemptEvent;
import com.bandup.modules.analytics.entity.QuestionSignal;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.NullValueMappingStrategy;

import java.time.Instant;
import java.util.UUID;

@Mapper(
        componentModel = "spring",
        nullValueIterableMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface AnalysisMapper {
    @Mapping(target = "eventType", source = "event.type")
    AttemptEvent toEntity(
            RecordEventsRequest.Event event, UUID userId, UUID attemptId, Instant receivedAt);

    @Mapping(target = "inferred", source = "inferredConfidence")
    @Mapping(target = "confirmed", source = "confirmedConfidence")
    @Mapping(target = "signs", source = "reasons.signs")
    @Mapping(target = "medianMs", source = "reasons.medianMs")
    AttemptAnalysisResponse.Signal toResponse(QuestionSignal signal);
}
