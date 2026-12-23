package com.bandup.modules.billing.mapper;

import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.PlanFeature;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface PlanMapper {
    PlanResponse toResponse(Plan plan);

    @Mapping(target = "feature", source = "featureCode")
    PlanResponse.Feature toResponse(PlanFeature feature);
}
