package com.bandup.modules.identity.service;

import com.bandup.modules.identity.dto.request.UpdateProfileRequest;
import com.bandup.modules.identity.dto.response.ProfileResponse;

import java.util.UUID;

public interface ProfileService {
    /** Defaults when nothing was saved yet; reading never writes. */
    ProfileResponse get(UUID userId);

    ProfileResponse update(UUID userId, UpdateProfileRequest request);

    ProfileResponse updateUiLocale(UUID userId, String uiLocale);
}
