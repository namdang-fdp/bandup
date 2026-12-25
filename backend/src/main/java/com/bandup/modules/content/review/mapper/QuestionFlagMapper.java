package com.bandup.modules.content.review.mapper;

import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.review.entity.QuestionFlag;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface QuestionFlagMapper {
    FlagReceipt toReceipt(QuestionFlag flag);
}
