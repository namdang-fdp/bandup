package com.bandup.modules.identity.mapper;

import com.bandup.modules.identity.dto.response.TokenResponse;
import com.bandup.modules.identity.entity.ApiToken;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ApiTokenMapper {
    TokenResponse toResponse(ApiToken token);
}
