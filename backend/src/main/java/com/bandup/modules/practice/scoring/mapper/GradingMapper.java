package com.bandup.modules.practice.scoring.mapper;

import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.entity.AiGrading;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.NullValueMappingStrategy;

import java.math.BigDecimal;

@Mapper(
        componentModel = "spring",
        nullValueIterableMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface GradingMapper {
    @Mapping(target = "score", source = "grading.overallScore")
    GradingResponse toResponse(AiGrading grading, BigDecimal maxScore);
}
