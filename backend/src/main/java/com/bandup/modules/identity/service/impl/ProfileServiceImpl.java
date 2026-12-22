package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.exception.IdentityError;
import com.bandup.modules.identity.mapper.ProfileMapper;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;
import com.bandup.modules.identity.service.ProfileService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ProfileServiceImpl implements ProfileService {
    AppUserRepository users;
    LearnerProfileRepository profiles;
    ProfileMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public ProfileResponse get(UUID userId) {
        AppUser user = users.findById(userId).orElseThrow(ProfileServiceImpl::notFound);
        return mapper.toResponse(user, profileOf(userId));
    }

    @Override
    @Transactional
    public ProfileResponse update(UUID userId, UpdateProfileRequest request) {
        validate(request);
        AppUser user = lock(userId);
        user.setDisplayName(request.displayName());
        LearnerProfile profile = profileOf(userId);
        mapper.update(profile, request);
        return mapper.toResponse(user, profiles.save(profile));
    }

    @Override
    @Transactional
    public ProfileResponse updateUiLocale(UUID userId, String uiLocale) {
        AppUser user = lock(userId);
        LearnerProfile profile = profileOf(userId);
        profile.setUiLocale(uiLocale);
        return mapper.toResponse(user, profiles.save(profile));
    }

    /** Serializes a user's writes, so two first writes cannot both insert a profile. */
    private AppUser lock(UUID userId) {
        return users.findLockedById(userId).orElseThrow(ProfileServiceImpl::notFound);
    }

    private LearnerProfile profileOf(UUID userId) {
        return profiles.findById(userId).orElseGet(() -> new LearnerProfile(userId));
    }

    private static void validate(UpdateProfileRequest request) {
        var exam = request.targetExam();
        var level = request.targetLevel();
        if ((exam == null) != (level == null) || exam != null && !exam.accepts(level)) {
            throw invalid("targetLevel");
        }
        // A sanity bound: past dates stay valid, but LocalDate accepts years Postgres cannot store.
        var date = request.examDate();
        if (date != null && (date.getYear() < 2000 || date.getYear() > 2100)) {
            throw invalid("examDate");
        }
        if (!ZoneId.getAvailableZoneIds().contains(request.timezone())) throw invalid("timezone");
    }

    private static ApiException invalid(String field) {
        return new ApiException(IdentityError.INVALID_PROFILE, Map.of("field", field));
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
