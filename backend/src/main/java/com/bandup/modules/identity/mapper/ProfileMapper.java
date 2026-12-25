package com.bandup.modules.identity.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.response.PictureUploadResponse;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.dto.response.PublicPageResponse;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

import java.time.Instant;

@Mapper(componentModel = "spring")
public interface ProfileMapper {
    @Mapping(target = "joinedAt", source = "user.createdAt")
    ProfileResponse toResponse(
            AppUser user,
            LearnerProfile profile,
            String avatarUrl,
            String coverUrl,
            Instant handleChangeableAt);

    PublicPageResponse toPublicPage(
            AppUser user, String avatarUrl, String coverUrl, String joinedMonth);

    PictureUploadResponse toResponse(ObjectStorage.Upload upload);

    @Mapping(target = "uiLocale", ignore = true)
    void update(@MappingTarget LearnerProfile profile, UpdateProfileRequest request);
}
