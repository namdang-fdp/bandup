package com.bandup.modules.identity.mapper;

import com.bandup.modules.identity.dto.response.ApiTokenResponse;
import com.bandup.modules.identity.entity.ApiToken;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ApiTokenMapper {
    ApiTokenResponse toResponse(ApiToken token);
}
