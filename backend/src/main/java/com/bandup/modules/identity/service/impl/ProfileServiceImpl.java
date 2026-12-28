package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.identity.api.PageGuard;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.request.UpdatePublicPageRequest;
import com.bandup.modules.identity.dto.response.PictureUploadResponse;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.dto.response.PublicPageResponse;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerMark;
import com.bandup.modules.identity.entity.LearnerMarkId;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.enumType.OnboardingMark;
import com.bandup.modules.identity.exception.IdentityError;
import com.bandup.modules.identity.mapper.ProfileMapper;
import com.bandup.modules.identity.policy.HandlePolicy;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerMarkRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;
import com.bandup.modules.identity.service.ProfileService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.BiConsumer;
import java.util.function.Function;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ProfileServiceImpl implements ProfileService {
    /** One kind of picture on a profile. Browsers send them small, far below the limit. */
    private record Picture(
            UploadPolicy policy,
            RateLimit limit,
            Function<AppUser, String> key,
            BiConsumer<AppUser, String> setKey) {
        Picture(String purpose, Function<AppUser, String> key, BiConsumer<AppUser, String> setKey) {
            this(
                    new UploadPolicy(purpose, Set.of("image/jpeg"), 1 << 20),
                    new RateLimit(purpose + "-upload", 10, 30),
                    key,
                    setKey);
        }
    }

    private static final Picture AVATAR =
            new Picture("avatar", AppUser::getAvatarKey, AppUser::setAvatarKey);
    private static final Picture COVER =
            new Picture("cover", AppUser::getCoverKey, AppUser::setCoverKey);

    /** Each try may tell that a name is taken. */
    private static final RateLimit HANDLE_LIMIT = new RateLimit("handle", 10, 30);

    /** Short, because a link keeps working after its learner hides the page. */
    static final Duration PUBLIC_TTL = Duration.ofMinutes(5);

    private static final Duration READ_TTL = Duration.ofHours(1);

    AppUserRepository users;
    LearnerProfileRepository profiles;
    LearnerMarkRepository marks;
    ProfileMapper mapper;
    HandlePolicy handles;
    PageGuard guard;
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
    @Transactional
    public ProfileResponse mark(UUID userId, String markName) {
        var mark =
                Arrays.stream(OnboardingMark.values())
                        .filter(it -> it.name().equals(markName))
                        .findFirst()
                        .orElseThrow(() -> invalid("mark"));
        AppUser user = lock(userId);
        var id = new LearnerMarkId(userId, mark);
        if (!marks.existsById(id)) marks.save(new LearnerMark(id));
        return response(user, profileOf(userId));
    }

    @Override
    public PictureUploadResponse createAvatarUpload(UUID userId) {
        return createUpload(AVATAR, userId);
    }

    @Override
    public ProfileResponse saveAvatar(UUID userId, String uploadKey) {
        return save(AVATAR, userId, uploadKey);
    }

    @Override
    public ProfileResponse deleteAvatar(UUID userId) {
        return replace(AVATAR, userId, null);
    }

    @Override
    public PictureUploadResponse createCoverUpload(UUID userId) {
        return createUpload(COVER, userId);
    }

    @Override
    public ProfileResponse saveCover(UUID userId, String uploadKey) {
        return save(COVER, userId, uploadKey);
    }

    @Override
    public ProfileResponse deleteCover(UUID userId) {
        return replace(COVER, userId, null);
    }

    // Not @Transactional: the failed write must be over before it is answered.
    @Override
    public ProfileResponse updatePublicPage(UUID userId, UpdatePublicPageRequest request) {
        try {
            return transaction.execute(status -> {
                AppUser user = lock(userId);
                if (!request.handle().equals(user.getHandle())) {
                    changeHandle(user, request.handle());
                }
                user.setBio(request.bio());
                return response(users.saveAndFlush(user), profileOf(userId));
            });
        } catch (DataIntegrityViolationException e) {
            // Only the unique handle can fail here: the request already checked the rest.
            throw new ApiException(IdentityError.HANDLE_TAKEN, null);
        }
    }

    private void changeHandle(AppUser user, String handle) {
        Instant now = Instant.now();
        Instant next = handles.changeableAt(user.getHandleChangedAt(), now);
        if (next != null) {
            throw new ApiException(IdentityError.HANDLE_LOCKED, Map.of("changeableAt", next));
        }
        limiter.check(HANDLE_LIMIT, user.getId());
        if (handles.isReserved(handle)) throw new ApiException(IdentityError.HANDLE_TAKEN, null);
        if (user.getHandle() != null) user.setHandleChangedAt(now);
        user.setHandle(handle);
    }

    @Override
    @Transactional
    public ProfileResponse updateVisibility(UUID userId, boolean visible) {
        AppUser user = lock(userId);
        if (visible && user.getHandle() == null) throw invalid("handle");
        user.setVisible(visible);
        return response(user, profileOf(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public PublicPageResponse publicPage(String handle, Principal reader) {
        String name = handle.toLowerCase(Locale.ROOT);
        if (!handles.isWellFormed(name)) throw notFound();
        AppUser user =
                users.findByHandle(name)
                        .filter(AppUser::isPublic)
                        .filter(owner ->
                                reader.permissions().contains("user:manage")
                                        || !guard.blocks(owner.getId(), reader.id()))
                        .orElseThrow(ProfileServiceImpl::notFound);
        var zone = ZoneId.of(profileOf(user.getId()).getTimezone());
        return mapper.toPublicPage(
                user,
                link(user.getAvatarKey(), PUBLIC_TTL),
                link(user.getCoverKey(), PUBLIC_TTL),
                YearMonth.from(user.getCreatedAt().atZone(zone)).toString());
    }

    @Override
    public void clearPublicPage(UUID actorId, UUID userId) {
        List<String> unused =
                transaction.execute(status -> {
                    AppUser user = lock(userId);
                    if (user.getStatus() == AccountStatus.DELETED) throw notFound();
                    var keys = Stream.of(user.getAvatarKey(), user.getCoverKey());
                    user.clearPublicPage();
                    return keys.filter(Objects::nonNull).toList();
                });
        log.info("User {} cleared the public page of user {}", actorId, userId);
        unused.forEach(this::deleteUnused);
    }

    private PictureUploadResponse createUpload(Picture picture, UUID userId) {
        limiter.check(picture.limit(), userId);
        return mapper.toResponse(storage.presignUpload(picture.policy(), userId, "image/jpeg"));
    }

    private ProfileResponse save(Picture picture, UUID userId, String uploadKey) {
        // Outside the transaction: copying a file can take seconds.
        String key = storage.promote(picture.policy(), userId, uploadKey).key();
        try {
            return replace(picture, userId, key);
        } catch (RuntimeException e) {
            deleteUnused(key);
            throw e;
        }
    }

    private ProfileResponse replace(Picture picture, UUID userId, String key) {
        var replaced = new AtomicReference<String>();
        ProfileResponse saved =
                transaction.execute(status -> {
                    AppUser user = lock(userId);
                    replaced.set(picture.key().apply(user));
                    picture.setKey().accept(user, key);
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
        return mapper.toResponse(
                user,
                profile,
                link(user.getAvatarKey(), READ_TTL),
                link(user.getCoverKey(), READ_TTL),
                handles.changeableAt(user.getHandleChangedAt(), Instant.now()),
                marks.findByIdUserId(user.getId()).stream()
                        .map(it -> it.getId().mark())
                        .sorted()
                        .toList());
    }

    /** Null without a picture. */
    private String link(String key, Duration ttl) {
        return key == null ? null : storage.presignRead(key, ttl);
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
