package com.bandup.modules.content.review.mapper;

import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.review.dto.response.FlagResponse;
import com.bandup.modules.content.review.entity.OpenFlag;
import com.bandup.modules.content.review.entity.QuestionFlag;
import com.bandup.modules.intake.api.dto.IntakePackageRef;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface QuestionFlagMapper {
    FlagReceipt toReceipt(QuestionFlag flag);

    @Mapping(target = "note", ignore = true)
    FlagResponse withoutNote(FlagResponse flag);

    /**
     * @param sent null for a test somebody wrote on the web
     */
    @Mapping(target = "id", source = "flag.id")
    @Mapping(target = "packageId", source = "sent.id")
    @Mapping(target = "packageTitle", source = "sent.title")
    FlagResponse toResponse(OpenFlag flag, IntakePackageRef sent);
}
