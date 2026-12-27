package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.intake.api.IntakeApi;
import com.bandup.modules.vocabulary.dto.request.ListSubmittedDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ReportDeckRequest;
import com.bandup.modules.vocabulary.dto.response.DeckFlagReceiptResponse;
import com.bandup.modules.vocabulary.dto.response.DeckFlagResponse;
import com.bandup.modules.vocabulary.entity.OpenDeckFlag;
import com.bandup.modules.vocabulary.enumType.DeckFlagStatus;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.mapper.DeckMapper;
import com.bandup.modules.vocabulary.repository.DeckFlagRepository;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.DeckSubmissionRepository;
import com.bandup.modules.vocabulary.service.DeckFlagService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckFlagServiceImpl implements DeckFlagService {
    private static final RateLimit LIMIT = new RateLimit("vocabulary-deck-flag", 10, 50);
    private static final Duration REPORTER_KEPT = Duration.ofDays(90);

    DeckFlagRepository flags;
    DeckRepository decks;
    DeckSubmissionRepository submissions;
    IntakeApi intake;
    RateLimiter limiter;
    DeckMapper mapper;

    @Override
    @Transactional
    public DeckFlagReceiptResponse report(UUID reporterId, UUID deckId, ReportDeckRequest request) {
        if (submissions.findByDeckIdAndStatus(deckId, SubmissionStatus.PUBLISHED).isEmpty())
            throw notFound();
        limiter.check(LIMIT, reporterId);
        // As precise as Postgres stores it.
        var now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        flags.insertOpen(
                UUID.randomUUID(), deckId, reporterId, request.reason(), request.note(), now);
        return new DeckFlagReceiptResponse(request.reason(), now);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<DeckFlagResponse> list(Principal actor, ListSubmittedDecksRequest request) {
        var found = flags.findOpen(PageRequest.of(request.page(), request.size()));
        var sent =
                intake.packagesOf(
                        found.stream()
                                .map(OpenDeckFlag::intakeItemId)
                                .filter(Objects::nonNull)
                                .toList());
        return found.map(flag -> {
            boolean own = flag.ownerId().equals(actor.id());
            return mapper.toResponse(
                    flag,
                    own,
                    own && !admin(actor) ? null : flag.note(),
                    flag.intakeItemId() == null ? null : sent.get(flag.intakeItemId()));
        });
    }

    @Override
    @Transactional
    public void resolve(Principal actor, UUID flagId) {
        close(actor, flagId, DeckFlagStatus.RESOLVED);
    }

    @Override
    @Transactional
    public void dismiss(Principal actor, UUID flagId) {
        close(actor, flagId, DeckFlagStatus.DISMISSED);
    }

    @Override
    @Transactional
    public void forgetReporters(Instant now) {
        flags.forgetReportersClosedBefore(now.minus(REPORTER_KEPT));
    }

    private void close(Principal actor, UUID flagId, DeckFlagStatus outcome) {
        var flag = flags.findLockedById(flagId).orElseThrow(DeckFlagServiceImpl::notFound);
        if (!admin(actor) && decks.findByIdAndOwnerId(flag.getDeckId(), actor.id()).isPresent())
            throw new ApiException(VocabularyError.OWN_DECK_FLAG, null);
        if (flag.getStatus() != DeckFlagStatus.OPEN)
            throw new ApiException(VocabularyError.DECK_FLAG_CLOSED, null);
        flag.close(outcome, actor.id());
    }

    /** Only ADMIN has this permission, and only with MFA and a sign-in under 12 hours old. */
    private static boolean admin(Principal actor) {
        return actor.permissions().contains("user:manage");
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
