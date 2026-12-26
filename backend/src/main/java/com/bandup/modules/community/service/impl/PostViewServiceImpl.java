package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.PostViewRepository;
import com.bandup.modules.community.service.PostViewService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Base64;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostViewServiceImpl implements PostViewService {
    private static final RateLimit LIMIT = new RateLimit("post-view", 30, 1_000);
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String HMAC = "HmacSHA256";

    PostRepository posts;
    PostPublicationRepository publications;
    PostViewRepository views;
    RateLimiter limiter;

    @Override
    @Transactional
    public void view(UUID actorId, String address, String browser, UUID postId) {
        if (!publications.existsById(postId)) throw new ApiException(CommonError.NOT_FOUND, null);
        if (actorId == null && address == null) return;
        limiter.check(LIMIT, actorId == null ? address : actorId);
        if (posts.findById(postId).orElseThrow().getAuthorId().equals(actorId)) return;

        var today = day(Instant.now());
        byte[] secret = new byte[32];
        RANDOM.nextBytes(secret);
        views.insertKeyIfAbsent(today, secret);
        String viewer = actorId == null ? address + "|" + browser : actorId.toString();
        String hash = hash(views.findKey(today).orElseThrow(), viewer);
        if (views.insertIfAbsent(postId, today, hash) == 0) return;
        views.countDay(postId, today);
        views.countTotal(postId);
    }

    @Override
    @Transactional
    public void forget(Instant now) {
        views.deleteKeysBefore(day(now));
    }

    static LocalDate day(Instant time) {
        return LocalDate.ofInstant(time, ZONE);
    }

    private static String hash(byte[] secret, String viewer) {
        try {
            var mac = Mac.getInstance(HMAC);
            mac.init(new SecretKeySpec(secret, HMAC));
            byte[] hash = mac.doFinal(viewer.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(hash);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
