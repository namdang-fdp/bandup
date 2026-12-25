package com.bandup.modules.identity.mapper;

import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring")
public interface ProfileMapper {
    @Mapping(target = "joinedAt", source = "user.createdAt")
    ProfileResponse toResponse(AppUser user, LearnerProfile profile);

    @Mapping(target = "uiLocale", ignore = true)
    void update(@MappingTarget LearnerProfile profile, UpdateProfileRequest request);
}
