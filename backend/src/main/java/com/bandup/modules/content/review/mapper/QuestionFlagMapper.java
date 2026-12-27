package com.bandup.modules.content.review.mapper;

import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.review.dto.response.FlagResponse;
import com.bandup.modules.content.review.entity.QuestionFlag;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface QuestionFlagMapper {
    FlagReceipt toReceipt(QuestionFlag flag);

    @Mapping(target = "note", ignore = true)
    FlagResponse withoutNote(FlagResponse flag);
}
