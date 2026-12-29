package com.bandup.modules.identity.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminCommand;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminOutcome;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.dto.request.SecurityActionRequest;
import com.bandup.modules.identity.dto.response.UserResponse;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.entity.Role;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.enumType.ErasureStatus;
import com.bandup.modules.identity.enumType.SecurityAction;
import com.bandup.modules.identity.event.AccountLockedEvent;
import com.bandup.modules.identity.exception.IdentityError;
import com.bandup.modules.identity.repository.AccountErasureRepository;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;
import com.bandup.modules.identity.service.AccountSecurityService;
import com.bandup.modules.identity.service.RoleService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AccountSecurityServiceImpl implements AccountSecurityService {
    /** Every call can test one code, so this is also what stops guessing. */
    private static final RateLimit LIMIT = new RateLimit("admin-security", 5, 50);

    BetterAuthAdapter auth;
    AppUserRepository users;
    LearnerProfileRepository profiles;
    AccountErasureRepository erasures;
    RoleService roles;
    ControlApi control;
    RateLimiter limiter;
    TransactionTemplate transaction;
    ApplicationEventPublisher events;

    // Not @Transactional: the HTTP call must not hold a DB connection. The auth service goes first
    // because its lock decides. If the status write below fails, the account stays blocked and the
    // administrator can repeat the action.
    @Override
    public UserResponse apply(UUID actorId, UUID userId, SecurityActionRequest request) {
        SecurityAction action = request.action();
        if (action == SecurityAction.RESET_TWO_FACTOR
                && (request.email() == null || request.email().isBlank())) {
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        }
        if (actorId.equals(userId)) throw new ApiException(IdentityError.OWN_ACCOUNT, null);
        AppUser target =
                users.findById(userId)
                        .filter(user -> user.getStatus() != AccountStatus.DELETED)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        // Taking ADMIN away first keeps the rule that one administrator always remains.
        if (roles.get(userId).roles().contains(Role.ADMIN)) {
            throw new ApiException(IdentityError.TARGET_IS_ADMIN, null);
        }
        // An open account would go on collecting data until the deletion starts.
        if (action == SecurityAction.UNLOCK
                && erasures.existsByUserIdAndStatusIn(userId, ErasureStatus.OPEN))
            throw new ApiException(IdentityError.ERASURE_PENDING, null);
        limiter.check(LIMIT, actorId);

        AppUser actor = users.findById(actorId).orElseThrow();
        String locale = profiles.findById(userId).map(LearnerProfile::getUiLocale).orElse("vi");
        var command =
                new AdminCommand(
                        action.getCommand(),
                        actor.getAuthUserId(),
                        target.getAuthUserId(),
                        request.reason(),
                        request.code(),
                        request.email(),
                        locale);
        switch (send(command)) {
            case DONE -> log.info("User {} applied {} to user {}", actorId, action, userId);
            case INVALID_CODE -> throw new ApiException(IdentityError.INVALID_CODE, null);
            case EMAIL_MISMATCH -> throw new ApiException(IdentityError.EMAIL_MISMATCH, null);
            case NO_TWO_FACTOR -> throw new ApiException(IdentityError.NO_TWO_FACTOR, null);
            case NOT_FOUND -> throw new ApiException(CommonError.NOT_FOUND, null);
        }
        transaction.executeWithoutResult(status -> {
            AppUser user = users.findLockedById(userId).orElseThrow();
            control.record(actorId, "ACCOUNT_" + action, userId, null);
            if (action == SecurityAction.LOCK) user.suspend();
            if (action == SecurityAction.UNLOCK) user.reactivate();
            if (action == SecurityAction.LOCK || action == SecurityAction.REVOKE_SESSIONS)
                events.publishEvent(new AccountLockedEvent(UUID.randomUUID(), userId));
        });
        return roles.get(userId);
    }

    private AdminOutcome send(AdminCommand command) {
        try {
            return auth.administer(command);
        } catch (RuntimeException e) {
            // The type only: a message could quote the request, which holds the code.
            log.warn("The auth service did not confirm: {}", e.getClass().getSimpleName());
            throw new ApiException(CommonError.AUTH_UNAVAILABLE, null);
        }
    }
}
