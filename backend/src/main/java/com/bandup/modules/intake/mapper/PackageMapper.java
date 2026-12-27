package com.bandup.modules.intake.mapper;

import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeCost;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;
import com.bandup.modules.intake.dto.response.FindingResponse;
import com.bandup.modules.intake.dto.response.IntakeUploadResponse;
import com.bandup.modules.intake.dto.response.PackageActionResponse;
import com.bandup.modules.intake.dto.response.PackageResponse;
import com.bandup.modules.intake.dto.response.PackageSummaryResponse;
import com.bandup.modules.intake.dto.response.SolveCostResponse;
import com.bandup.modules.intake.entity.ActionResult;
import com.bandup.modules.intake.entity.IntakePackage;
import com.bandup.modules.intake.entity.ItemSummary;
import com.bandup.modules.intake.entity.PackageAction;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface PackageMapper {
    FindingResponse toResponse(IntakeFinding finding);

    List<FindingResponse> toResponses(List<IntakeFinding> findings);

    PackageResponse.Content toResponse(IntakeContent content);

    IntakeUploadResponse toResponse(IntakeUpload upload);

    @Mapping(target = "state", source = "item.state")
    @Mapping(target = "content", source = "content")
    PackageResponse.Item toResponse(ItemSummary item, IntakeContent content);

    @Mapping(target = "items", source = "items")
    @Mapping(target = "source", source = "sent")
    PackageResponse toResponse(
            IntakePackage sent, boolean processing, List<PackageResponse.Item> items);

    PackageSummaryResponse toResponse(
            IntakePackage sent,
            int total,
            int pending,
            int rejected,
            int drafts,
            int inReview,
            int published,
            int archived);

    SolveCostResponse toResponse(IntakeCost cost);

    PackageActionResponse.Result toResponse(ActionResult result);

    @Mapping(target = "total", expression = "java(action.getItems().size())")
    PackageActionResponse toResponse(PackageAction action);

    default PackageResponse.Source source(IntakePackage sent) {
        return sent.getSourceKind() == null
                ? null
                : new PackageResponse.Source(
                        sent.getSourceKind(), sent.getSourceName(), sent.getSourceUrl());
    }
}
