package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.response.AvatarUploadResponse;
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
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.ZoneId;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ProfileServiceImpl implements ProfileService {
    /** The browser sends a square of 512 pixels, far below this. */
    private static final UploadPolicy AVATAR =
            new UploadPolicy("avatar", Set.of("image/jpeg"), 1 << 20);

    private static final RateLimit UPLOAD_LIMIT = new RateLimit("avatar-upload", 10, 30);
    private static final Duration READ_TTL = Duration.ofHours(1);

    AppUserRepository users;
    LearnerProfileRepository profiles;
    ProfileMapper mapper;
    ObjectStorage storage;
    RateLimiter limiter;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public ProfileResponse get(UUID userId) {
        AppUser user = users.findById(userId).orElseThrow(ProfileServiceImpl::notFound);
        return response(user, profileOf(userId));
    }

    @Override
    @Transactional
    public ProfileResponse update(UUID userId, UpdateProfileRequest request) {
        validate(request);
        AppUser user = lock(userId);
        user.setDisplayName(request.displayName());
        LearnerProfile profile = profileOf(userId);
        mapper.update(profile, request);
        return response(user, profiles.save(profile));
    }

    @Override
    @Transactional
    public ProfileResponse updateUiLocale(UUID userId, String uiLocale) {
        AppUser user = lock(userId);
        LearnerProfile profile = profileOf(userId);
        profile.setUiLocale(uiLocale);
        return response(user, profiles.save(profile));
    }

    @Override
    public AvatarUploadResponse createAvatarUpload(UUID userId) {
        limiter.check(UPLOAD_LIMIT, userId);
        return mapper.toResponse(storage.presignUpload(AVATAR, userId, "image/jpeg"));
    }

    @Override
    public ProfileResponse saveAvatar(UUID userId, String uploadKey) {
        // Outside the transaction: copying a file can take seconds.
        String key = storage.promote(AVATAR, userId, uploadKey).key();
        try {
            return replaceAvatar(userId, key);
        } catch (RuntimeException e) {
            deleteUnused(key);
            throw e;
        }
    }

    @Override
    public ProfileResponse deleteAvatar(UUID userId) {
        return replaceAvatar(userId, null);
    }

    private ProfileResponse replaceAvatar(UUID userId, String key) {
        var replaced = new AtomicReference<String>();
        ProfileResponse saved =
                transaction.execute(status -> {
                    AppUser user = lock(userId);
                    replaced.set(user.getAvatarKey());
                    user.setAvatarKey(key);
                    return response(user, profileOf(userId));
                });
        if (replaced.get() != null) deleteUnused(replaced.get());
        return saved;
    }

    private void deleteUnused(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException e) {
            // The save already succeeded or failed on its own; an orphan only costs space.
            log.warn("Could not delete an unused picture: {}", e.getClass().getName());
        }
    }

    private ProfileResponse response(AppUser user, LearnerProfile profile) {
        String key = user.getAvatarKey();
        return mapper.toResponse(
                user, profile, key == null ? null : storage.presignRead(key, READ_TTL));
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
