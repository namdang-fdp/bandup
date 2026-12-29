package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.event.FreeAiClaimedEvent;
import com.bandup.modules.billing.exception.BillingError;
import com.bandup.modules.billing.repository.FreeAiClaimRepository;
import com.bandup.modules.billing.service.FreeAiService;
import com.bandup.modules.billing.service.SubscriptionService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class FreeAiServiceImpl implements FreeAiService {
    BetterAuthAdapter auth;
    FreeAiClaimRepository claims;
    SubscriptionService subscriptions;
    TransactionTemplate transaction;
    ApplicationEventPublisher events;

    // Not @Transactional: the HTTP call must not hold a DB connection.
    @Override
    public MyPlanResponse claim(UUID userId, String session) {
        if (!claims.existsById(userId)) {
            String google = googleAccount(session);
            if (google == null) throw new ApiException(BillingError.GOOGLE_REQUIRED, null);
            Integer added =
                    transaction.execute(status -> {
                        int rows = claims.insertIfAbsent(userId, google, Instant.now());
                        if (rows > 0) events.publishEvent(new FreeAiClaimedEvent(userId));
                        return rows;
                    });
            // Nothing added is fine when a parallel click of the same user won.
            if (added == 0 && !claims.existsById(userId))
                throw new ApiException(BillingError.FREE_AI_TAKEN, null);
        }
        return subscriptions.mine(userId);
    }

    private String googleAccount(String session) {
        try {
            return auth.googleAccount(session);
        } catch (RuntimeException e) {
            log.warn("The auth service did not answer: {}", e.getClass().getSimpleName());
            throw new ApiException(CommonError.AUTH_UNAVAILABLE, null);
        }
    }
}
