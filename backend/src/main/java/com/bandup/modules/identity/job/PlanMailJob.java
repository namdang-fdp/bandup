package com.bandup.modules.identity.job;

import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.PlanEndingMail;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.identity.entity.PlanMail;
import com.bandup.modules.identity.enumType.PlanMailStatus;
import com.bandup.modules.identity.repository.PlanMailRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Sends one plan notice. No transaction is open while the auth service sends. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlanMailJob {
    public static final String KIND = "identity.plan-mail";

    PlanMailRepository mails;
    IdentityApi identity;
    BetterAuthAdapter auth;

    /** A failure of auth leaves this method, so JobRunr tries again; the id stays the same. */
    @Job(name = "Send plan notice %0")
    public void run(UUID noticeId) {
        var mail =
                mails.findById(noticeId)
                        .filter(found -> found.getStatus() == PlanMailStatus.PENDING)
                        .orElse(null);
        if (mail == null) return;
        var end = send(mail);
        mails.end(noticeId, end, Instant.now());
    }

    private PlanMailStatus send(PlanMail mail) {
        var left = Duration.between(Instant.now(), mail.getEndsAt());
        // The last day has a notice of its own.
        if (!left.isPositive() || (!mail.isLastDay() && left.toHours() < 24))
            return PlanMailStatus.SKIPPED;
        var recipient = identity.mailRecipient(mail.getUserId()).orElse(null);
        if (recipient == null) return PlanMailStatus.SKIPPED;
        boolean sent =
                auth.planEnding(
                        new PlanEndingMail(
                                mail.getNoticeId(),
                                recipient.authUserId(),
                                recipient.displayName(),
                                recipient.locale(),
                                mail.getPlanName(),
                                mail.getEndsAt(),
                                mail.isLastDay()));
        return sent ? PlanMailStatus.SENT : PlanMailStatus.SKIPPED;
    }
}
