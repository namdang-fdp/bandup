package com.bandup.modules.identity.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.identity.dto.request.CreateTokenRequest;
import com.bandup.modules.identity.dto.response.CreatedTokenResponse;
import com.bandup.modules.identity.dto.response.TokenResponse;

import java.util.List;
import java.util.UUID;

public interface ApiTokenService {
    /** Newest first, expired ones included, revoked ones not. */
    List<TokenResponse> list(UUID userId);

    CreatedTokenResponse create(Principal user, CreateTokenRequest request);

    /** Applies to the next request. */
    void revoke(UUID userId, UUID tokenId);
}
