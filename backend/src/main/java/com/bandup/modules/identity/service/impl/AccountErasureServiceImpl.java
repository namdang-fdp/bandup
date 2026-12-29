package com.bandup.modules.identity.service.impl;

import com.bandup.common.erasure.PersonalData;
import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.AdminCommand;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.dto.request.EraseAccountRequest;
import com.bandup.modules.identity.dto.response.ErasurePreviewResponse;
import com.bandup.modules.identity.dto.response.ErasureResponse;
import com.bandup.modules.identity.entity.AccountErasure;
import com.bandup.modules.identity.entity.AccountErasureStep;
import com.bandup.modules.identity.entity.AppUser;
import com.bandup.modules.identity.entity.LearnerProfile;
import com.bandup.modules.identity.entity.Role;
import com.bandup.modules.identity.enumType.AccountStatus;
import com.bandup.modules.identity.enumType.ErasureStatus;
import com.bandup.modules.identity.enumType.ErasureStepState;
import com.bandup.modules.identity.event.AccountLockedEvent;
import com.bandup.modules.identity.exception.IdentityError;
import com.bandup.modules.identity.mapper.ErasureMapper;
import com.bandup.modules.identity.repository.AccountErasureRepository;
import com.bandup.modules.identity.repository.AccountErasureStepRepository;
import com.bandup.modules.identity.repository.ApiTokenRepository;
import com.bandup.modules.identity.repository.AppUserRepository;
import com.bandup.modules.identity.repository.LearnerProfileRepository;
import com.bandup.modules.identity.service.AccountErasureService;
import com.bandup.modules.identity.service.RoleService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AccountErasureServiceImpl implements AccountErasureService {
    public static final String JOB = "identity.erase-account";

    /** Every call can test one code, so this is also what stops guessing. */
    private static final RateLimit LIMIT = new RateLimit("admin-erasure", 5, 50);

    /** Long enough to notice a mistake or a stolen mailbox. */
    private static final Duration WAIT = Duration.ofHours(24);

    /** Too little time left to ask the auth service and still be sure nothing started. */
    private static final Duration MARGIN = Duration.ofSeconds(30);

    /** As long as the note in the storage. */
    private static final Duration KEPT = Duration.ofDays(100);

    AccountErasureRepository erasures;
    AccountErasureStepRepository steps;
    AppUserRepository users;
    LearnerProfileRepository profiles;
    ApiTokenRepository tokens;
    RoleService roles;
    ControlApi control;
    BetterAuthAdapter auth;
    ObjectStorage storage;
    RateLimiter limiter;
    TransactionTemplate transaction;
    ApplicationEventPublisher events;
    ErasureMapper mapper;
    List<PersonalData> parts;

    @Override
    public ErasurePreviewResponse preview(UUID actorId, UUID userId) {
        erasable(actorId, userId);
        var items = new ArrayList<ErasurePreviewResponse.Item>();
        var counts = new HashMap<String, Long>();
        parts.stream()
                .sorted(Comparator.comparing(part -> PersonalData.ORDER.indexOf(part.part())))
                .map(part -> part.count(userId))
                .forEach(found -> {
                    counts.putAll(found);
                    found.entrySet().stream()
                            .filter(entry -> entry.getValue() > 0)
                            .filter(entry ->
                                    !List.of("orders", "paidPlans").contains(entry.getKey()))
                            .sorted(Map.Entry.comparingByKey())
                            .map(entry ->
                                    new ErasurePreviewResponse.Item(
                                            entry.getKey(), entry.getValue()))
                            .forEach(items::add);
                });
        return new ErasurePreviewResponse(
                items, counts.getOrDefault("orders", 0L), counts.getOrDefault("paidPlans", 0L) > 0);
    }

    @Override
    @Transactional(readOnly = true)
    public ErasureResponse get(UUID userId) {
        return erasures.findFirstByUserIdOrderByCreatedAtDescIdDesc(userId)
                .map(this::response)
                .orElse(null);
    }

    // Not @Transactional: as in AccountSecurityServiceImpl, the auth service goes first and
    // decides.
    // If the writes below fail, the account is locked and the order can be given again.
    @Override
    public ErasureResponse order(UUID actorId, UUID userId, EraseAccountRequest request) {
        AppUser target = erasable(actorId, userId);
        if (pending(userId)) throw new ApiException(IdentityError.ERASURE_PENDING, null);
        limiter.check(LIMIT, actorId);
        administer("erase", actorId, target, request.reason(), request.code(), request.email());
        return transaction.execute(status -> {
            var user =
                    users.findLockedById(userId).orElseThrow(AccountErasureServiceImpl::notFound);
            if (pending(userId)) throw new ApiException(IdentityError.ERASURE_PENDING, null);
            boolean wasLocked = user.getStatus() == AccountStatus.SUSPENDED;
            user.suspend();
            tokens.deleteByUserId(userId);
            control.record(actorId, "ACCOUNT_ERASE", userId, null);
            events.publishEvent(new AccountLockedEvent(UUID.randomUUID(), userId));
            log.info("User {} ordered the deletion of user {}", actorId, userId);
            return response(
                    save(
                            AccountErasure.ordered(
                                    userId, actorId, Instant.now().plus(WAIT), wasLocked)));
        });
    }

    @Override
    public ErasureResponse cancel(UUID actorId, UUID userId, String code) {
        var order = open(userId);
        if (!order.cancellable(Instant.now().plus(MARGIN)))
            throw new ApiException(IdentityError.ERASURE_STARTED, null);
        limiter.check(LIMIT, actorId);
        administer(
                order.isWasLocked() ? "keep" : "spare",
                actorId,
                users.findById(userId).orElseThrow(AccountErasureServiceImpl::notFound),
                "Deletion taken back",
                code,
                null);
        transaction.executeWithoutResult(status -> {
            var locked = erasures.findLockedById(order.getId()).orElseThrow();
            if (!locked.cancellable(Instant.now()))
                throw new ApiException(IdentityError.ERASURE_STARTED, null);
            locked.cancel(Instant.now());
            if (!locked.isWasLocked()) users.findLockedById(userId).orElseThrow().reactivate();
            control.record(actorId, "ACCOUNT_ERASE_CANCEL", userId, null);
        });
        log.info("User {} took back the deletion of user {}", actorId, userId);
        return get(userId);
    }

    @Override
    @Transactional
    public ErasureResponse retry(UUID actorId, UUID userId) {
        var order = erasures.findLockedById(open(userId).getId()).orElseThrow();
        if (order.getStatus() != ErasureStatus.FAILED)
            throw new ApiException(IdentityError.ERASURE_NOT_FAILED, null);
        order.restart();
        steps.findByErasureIdOrderByPosition(order.getId()).forEach(AccountErasureStep::restart);
        control.record(actorId, "ACCOUNT_ERASE_RETRY", userId, null);
        return response(order);
    }

    @Override
    public boolean pending(UUID userId) {
        return erasures.existsByUserIdAndStatusIn(userId, ErasureStatus.OPEN);
    }

    @Override
    public List<Due> due(Instant now) {
        return erasures.findDue(now).stream()
                .map(order ->
                        new Due(
                                order.getId(),
                                JobIds.stable(JOB + "." + order.getRestarts(), order.getId())))
                .toList();
    }

    @Override
    @Transactional
    public Work begin(UUID erasureId) {
        var order = erasures.findLockedById(erasureId).orElse(null);
        if (order == null || !order.begin(Instant.now())) return null;
        var left =
                steps.findByErasureIdOrderByPosition(erasureId).stream()
                        .filter(step -> step.getState() != ErasureStepState.DONE)
                        .map(AccountErasureStep::getPart)
                        .toList();
        return new Work(order.getUserId(), left);
    }

    @Override
    @Transactional
    public void finishPart(UUID erasureId, String part) {
        var order = erasures.findLockedById(erasureId).orElseThrow();
        steps.findByErasureIdAndPart(erasureId, part).orElseThrow().finish(Instant.now());
        if (steps.findByErasureIdOrderByPosition(erasureId).stream()
                .allMatch(step -> step.getState() == ErasureStepState.DONE)) {
            order.finish(Instant.now());
            log.info("The account of user {} is deleted", order.getUserId());
        }
    }

    @Override
    @Transactional
    public void failPart(UUID erasureId, String part, String error) {
        erasures.findLockedById(erasureId).orElseThrow().fail();
        steps.findByErasureIdAndPart(erasureId, part).orElseThrow().fail(error);
    }

    @Override
    public void clear(Instant now) {
        erasures.deleteFinishedBefore(now.minus(KEPT));
    }

    @Override
    public Restored afterRestore() {
        var gone = storage.erasures();
        return transaction.execute(status -> {
            var takenBack = new ArrayList<UUID>();
            for (var order : erasures.findByStatus(ErasureStatus.WAITING)) {
                if (gone.contains(order.getUserId())) continue;
                order.cancel(Instant.now());
                takenBack.add(order.getUserId());
            }
            int again = 0;
            for (var userId : gone) {
                var user = users.findLockedById(userId).orElse(null);
                if (user == null) continue;
                user.suspend();
                tokens.deleteByUserId(userId);
                // An older order would write to the person once more.
                erasures.findByUserIdAndStatusIn(userId, ErasureStatus.OPEN)
                        .ifPresent(order -> order.cancel(Instant.now()));
                erasures.flush();
                save(AccountErasure.repeated(userId, Instant.now()));
                again++;
            }
            return new Restored(again, takenBack);
        });
    }

    private AccountErasure save(AccountErasure order) {
        var saved = erasures.saveAndFlush(order);
        for (int i = 0; i < PersonalData.ORDER.size(); i++)
            steps.save(new AccountErasureStep(saved.getId(), PersonalData.ORDER.get(i), i));
        steps.flush();
        return saved;
    }

    private AccountErasure open(UUID userId) {
        return erasures.findByUserIdAndStatusIn(userId, ErasureStatus.OPEN)
                .orElseThrow(AccountErasureServiceImpl::notFound);
    }

    private AppUser erasable(UUID actorId, UUID userId) {
        if (actorId.equals(userId)) throw new ApiException(IdentityError.OWN_ACCOUNT, null);
        AppUser target = users.findById(userId).orElseThrow(AccountErasureServiceImpl::notFound);
        // Taking ADMIN away first keeps the rule that one administrator always remains.
        if (roles.get(userId).roles().contains(Role.ADMIN))
            throw new ApiException(IdentityError.TARGET_IS_ADMIN, null);
        return target;
    }

    private void administer(
            String action, UUID actorId, AppUser target, String reason, String code, String email) {
        String locale =
                profiles.findById(target.getId()).map(LearnerProfile::getUiLocale).orElse("vi");
        String actor = users.findById(actorId).orElseThrow().getAuthUserId();
        var command =
                new AdminCommand(
                        action, actor, target.getAuthUserId(), reason, code, email, locale);
        switch (send(command)) {
            case DONE -> {}
            case INVALID_CODE -> throw new ApiException(IdentityError.INVALID_CODE, null);
            case EMAIL_MISMATCH -> throw new ApiException(IdentityError.EMAIL_MISMATCH, null);
            case NO_TWO_FACTOR, NOT_FOUND -> throw notFound();
        }
    }

    private BetterAuthAdapter.AdminOutcome send(AdminCommand command) {
        try {
            return auth.administer(command);
        } catch (RuntimeException e) {
            // The type only: a message could quote the request, which holds the code and the
            // address.
            log.warn("The auth service did not confirm: {}", e.getClass().getSimpleName());
            throw new ApiException(CommonError.AUTH_UNAVAILABLE, null);
        }
    }

    private ErasureResponse response(AccountErasure order) {
        return mapper.toResponse(order, steps.findByErasureIdOrderByPosition(order.getId()));
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
