package com.bandup.modules.room.mapper;

import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.room.dto.response.PlanScoreResponse;
import com.bandup.modules.room.dto.response.StudyPlanResponse;
import com.bandup.modules.room.entity.StudyPlan;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.time.Instant;

@Mapper(componentModel = "spring")
public interface StudyPlanMapper {
    @Mapping(target = "id", source = "plan.id")
    @Mapping(target = "title", source = "plan.title")
    StudyPlanResponse toResponse(
            StudyPlan plan,
            StudyPlanResponse.PlannedTest test,
            boolean reminding,
            Instant boardSince);

    PlanScoreResponse.SkillScore toScore(AttemptReport.Score score);
}
