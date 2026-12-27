package com.bandup.modules.content.review.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.catalog.service.ExamSealService;
import com.bandup.modules.content.review.dto.request.ListFlagsRequest;
import com.bandup.modules.content.review.dto.response.FlagResponse;
import com.bandup.modules.content.review.dto.response.MyTestFlagResponse;
import com.bandup.modules.content.review.entity.OpenFlag;
import com.bandup.modules.content.review.enumType.FlagReason;
import com.bandup.modules.content.review.enumType.FlagStatus;
import com.bandup.modules.content.review.exception.ReviewError;
import com.bandup.modules.content.review.mapper.QuestionFlagMapper;
import com.bandup.modules.content.review.repository.QuestionFlagRepository;
import com.bandup.modules.content.review.service.QuestionFlagService;
import com.bandup.modules.intake.api.IntakeApi;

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
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class QuestionFlagServiceImpl implements QuestionFlagService {
    private static final Duration REPORTER_KEPT = Duration.ofDays(90);

    QuestionFlagRepository flags;
    ExamSealService seals;
    QuestionFlagMapper mapper;
    IntakeApi intake;

    @Override
    @Transactional
    public FlagReceipt report(
            UUID reporterId, UUID testId, UUID questionId, FlagReason reason, String note) {
        for (int tries = 0; tries < 3; tries++) {
            // As precise as Postgres stores it, so sending it again shows the same time.
            var now = Instant.now().truncatedTo(ChronoUnit.MICROS);
            flags.insertOpen(UUID.randomUUID(), testId, questionId, reporterId, reason, note, now);
            var open = flags.findOpen(reporterId, testId, questionId, reason);
            if (open.isPresent()) return mapper.toReceipt(open.get());
            // A reviewer closed the older report between the two statements.
        }
        throw new IllegalStateException("The report was closed three times while it was sent");
    }

    @Override
    @Transactional(readOnly = true)
    public Page<FlagResponse> list(Principal actor, ListFlagsRequest request) {
        var found =
                flags.findOpen(
                        admin(actor) ? null : actor.id(),
                        PageRequest.of(request.page(), request.size()));
        var sent =
                intake.packagesOf(
                        found.stream()
                                .map(OpenFlag::intakeItemId)
                                .filter(Objects::nonNull)
                                .toList());
        return found.map(flag -> {
            var shown = mapper.toResponse(flag, sent.get(flag.intakeItemId()));
            // Learners often write the right answer into their report.
            return flag.note() != null && seals.sealed(actor.id(), flag.testId())
                    ? mapper.withoutNote(shown)
                    : shown;
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<MyTestFlagResponse> listMine(UUID actorId, UUID testId) {
        if (!flags.isAuthor(actorId, testId)) throw notFound();
        seals.check(actorId, testId);
        return flags.findOpenOf(testId);
    }

    @Override
    @Transactional
    public void resolve(Principal actor, UUID flagId) {
        close(actor, flagId, FlagStatus.RESOLVED);
    }

    @Override
    @Transactional
    public void dismiss(Principal actor, UUID flagId) {
        close(actor, flagId, FlagStatus.DISMISSED);
    }

    @Override
    @Transactional
    public void forgetReporters(Instant now) {
        flags.forgetReportersClosedBefore(now.minus(REPORTER_KEPT));
    }

    private void close(Principal actor, UUID flagId, FlagStatus outcome) {
        var flag = flags.findLockedById(flagId).orElseThrow(QuestionFlagServiceImpl::notFound);
        if (!admin(actor) && flags.isAuthor(actor.id(), flag.getTestId()))
            throw new ApiException(ReviewError.OWN_FLAG, null);
        if (flag.getStatus() != FlagStatus.OPEN)
            throw new ApiException(ReviewError.FLAG_CLOSED, null);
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
