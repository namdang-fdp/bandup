package com.bandup.modules.community.mapper;

import com.bandup.modules.community.dto.response.PersonResponse;
import com.bandup.modules.identity.api.dto.LearnerCard;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface CommentMapper {
    PersonResponse toResponse(LearnerCard card);
}
