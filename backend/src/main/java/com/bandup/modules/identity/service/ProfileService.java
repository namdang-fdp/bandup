package com.bandup.modules.identity.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.request.UpdatePublicPageRequest;
import com.bandup.modules.identity.dto.response.PictureUploadResponse;
import com.bandup.modules.identity.dto.response.ProfileResponse;
import com.bandup.modules.identity.dto.response.PublicPageResponse;
import com.bandup.modules.identity.enumType.OnboardingMark;

import java.util.UUID;

public interface ProfileService {
    /** Defaults when nothing was saved yet; reading never writes. */
    ProfileResponse get(UUID userId);

    ProfileResponse update(UUID userId, UpdateProfileRequest request);

    ProfileResponse updateUiLocale(UUID userId, String uiLocale);

    /** Keeps the first time; repeating it changes nothing. */
    ProfileResponse mark(UUID userId, OnboardingMark mark);

    PictureUploadResponse createAvatarUpload(UUID userId);

    ProfileResponse saveAvatar(UUID userId, String uploadKey);

    /** Succeeds when there is no picture. */
    ProfileResponse deleteAvatar(UUID userId);

    PictureUploadResponse createCoverUpload(UUID userId);

    ProfileResponse saveCover(UUID userId, String uploadKey);

    /** Succeeds when there is no cover. */
    ProfileResponse deleteCover(UUID userId);

    ProfileResponse updatePublicPage(UUID userId, UpdatePublicPageRequest request);

    /** Applies to the next request of anybody. */
    ProfileResponse updateVisibility(UUID userId, boolean visible);

    /**
     * Fails in the same way for a hidden, locked, deleted and unknown learner, and for one who
     * blocked the reader. Blocking does not stop administrators, who take pages down.
     */
    PublicPageResponse publicPage(String handle, Principal reader);

    /** An administrator hides the page and removes everything the learner put on it. */
    void clearPublicPage(UUID actorId, UUID userId);
}
