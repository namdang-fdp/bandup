package com.bandup.modules.identity.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.CreateApiTokenRequest;
import com.bandup.modules.identity.dto.response.ApiTokenResponse;
import com.bandup.modules.identity.dto.response.CreatedApiTokenResponse;

import java.util.List;
import java.util.UUID;

public interface ApiTokenService {
    /** Newest first, expired ones included, revoked ones not. */
    List<ApiTokenResponse> list(UUID userId);

    CreatedApiTokenResponse create(Principal user, CreateApiTokenRequest request);

    /** Applies to the next request. */
    void revoke(UUID userId, UUID tokenId);
}
