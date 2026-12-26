package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.AdminAccess;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.common.security.TokenAuthenticator;
import com.bandup.modules.identity.dto.request.CreateApiTokenRequest;
import com.bandup.modules.identity.dto.response.ApiTokenResponse;
import com.bandup.modules.identity.dto.response.CreatedApiTokenResponse;
import com.bandup.modules.identity.entity.ApiToken;
import com.bandup.modules.identity.entity.Role;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.exception.IdentityError;
import com.bandup.modules.identity.mapper.ApiTokenMapper;
import com.bandup.modules.identity.repository.ApiTokenRepository;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.RoleRepository;
import com.bandup.modules.identity.service.ApiTokenService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ApiTokenServiceImpl implements ApiTokenService, TokenAuthenticator {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String PREFIX = "bup_";
    private static final int USABLE = 10;

    /** The only thing a token may do. It is in no role, so no session has it. */
    private static final Set<String> PERMISSIONS = Set.of("intake:send");

    ApiTokenRepository tokens;
    AppUserRepository users;
    RoleRepository roles;
    ApiTokenMapper mapper;

    @Override
    public List<ApiTokenResponse> list(UUID userId) {
        return tokens.findByUserIdAndRevokedAtIsNullOrderByCreatedAtDesc(userId).stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public CreatedApiTokenResponse create(Principal user, CreateApiTokenRequest request) {
        if (request.bulk() && !user.permissions().contains("user:manage"))
            throw new ApiException(CommonError.FORBIDDEN, null);
        // Locked, so two requests cannot both be the tenth.
        users.findLockedById(user.id()).orElseThrow();
        var now = Instant.now();
        if (tokens.countByUserIdAndRevokedAtIsNullAndExpiresAtAfter(user.id(), now) >= USABLE)
            throw new ApiException(IdentityError.TOO_MANY_TOKENS, null);
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        var saved =
                tokens.saveAndFlush(
                        new ApiToken(
                                user.id(),
                                request.name(),
                                hash(token),
                                request.bulk(),
                                now.plus(Duration.ofDays(request.days()))));
        return new CreatedApiTokenResponse(token, mapper.toResponse(saved));
    }

    @Override
    @Transactional
    public void revoke(UUID userId, UUID tokenId) {
        tokens.findByIdAndUserIdAndRevokedAtIsNull(tokenId, userId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null))
                .setRevokedAt(Instant.now());
    }

    @Override
    @Transactional
    public Optional<Caller> authenticate(String value) {
        if (!value.matches("bup_[A-Za-z0-9_-]{43}")) return Optional.empty();
        var now = Instant.now();
        var token =
                tokens.findByTokenHashAndRevokedAtIsNullAndExpiresAtAfter(hash(value), now)
                        .orElse(null);
        if (token == null) return Optional.empty();
        var user = users.findById(token.getUserId()).orElseThrow();
        if (user.getStatus() != AccountStatus.ACTIVE) return Optional.empty();
        if (token.isBulk()
                && roles.findByUserId(user.getId()).stream()
                        .noneMatch(role -> role.getCode().equals(Role.ADMIN)))
            return Optional.empty();
        if (token.getLastUsedAt() == null
                || token.getLastUsedAt().isBefore(now.minus(Duration.ofMinutes(1))))
            token.setLastUsedAt(now);
        return Optional.of(
                new Caller(
                        new Principal(
                                user.getId(),
                                user.getDisplayName(),
                                new TreeSet<>(PERMISSIONS),
                                AdminAccess.NONE),
                        new Token(token.getId(), token.getName(), token.isBulk())));
    }

    /** The token is random and long, so a slow hash would add nothing. */
    private static String hash(String token) {
        try {
            return HexFormat.of()
                    .formatHex(
                            MessageDigest.getInstance("SHA-256")
                                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
