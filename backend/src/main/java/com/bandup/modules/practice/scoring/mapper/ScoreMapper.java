package com.bandup.modules.practice.scoring.mapper;

import com.bandup.modules.practice.scoring.dto.response.OverallScoreResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.entity.ScoreResult;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface ScoreMapper {
    @Mapping(target = "sectionId", source = "section.sectionId")
    ScoreResponse toResponse(ScoreResult score);

    @Mapping(target = "score", source = "scaledScore")
    OverallScoreResponse toOverall(ScoreResult score);

    List<ScoreResponse> toResponses(List<ScoreResult> scores);
}
