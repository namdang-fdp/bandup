package com.bandup.modules.community.mapper;

import com.bandup.modules.community.dto.response.FriendResponse;
import com.bandup.modules.community.enumType.FriendRelation;
import com.bandup.modules.identity.api.dto.LearnerCard;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface FriendMapper {
    FriendResponse toResponse(LearnerCard card, FriendRelation relation);
}
