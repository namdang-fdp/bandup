package com.bandup.modules.billing.job;

import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.PlanNoticeStage;
import com.bandup.modules.billing.enumType.SubscriptionStatus;
import com.bandup.modules.billing.event.PlanEndingEvent;
import com.bandup.modules.billing.repository.PlanNoticeRepository;
import com.bandup.modules.billing.repository.SubscriptionRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Says once per stage that a plan ends soon. The next run is the retry. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlanNoticeJob {
    private static final Duration AHEAD = Duration.ofDays(3);
    private static final Duration LAST_DAY = Duration.ofDays(1);

    SubscriptionRepository subscriptions;
    PlanNoticeRepository notices;
    ApplicationEventPublisher events;
    TransactionTemplate transaction;

    @Recurring(id = "billing.plan-ending", interval = "${bandup.billing.plan-notice-interval}")
    @Job(name = "Announce plans that end soon", retries = 0)
    public void run() {
        run(Instant.now());
    }

    public void run(Instant now) {
        for (var found :
                subscriptions.findByStatusAndEndsAtBetween(
                        SubscriptionStatus.ACTIVE, now, now.plus(AHEAD))) {
            try {
                transaction.executeWithoutResult(status -> announce(found, now));
            } catch (RuntimeException e) {
                // One plan's trouble must not keep the others waiting.
                log.error("The end of plan {} was not announced", found.getId(), e);
            }
        }
    }

    private void announce(Subscription found, Instant now) {
        var endsAt = found.getEndsAt();
        boolean lastDay = Duration.between(now, endsAt).compareTo(LAST_DAY) < 0;
        var stage = lastDay ? PlanNoticeStage.LAST_DAY : PlanNoticeStage.THREE_DAYS;
        var noticeId = UUID.randomUUID();
        if (notices.insertIfAbsent(noticeId, found.getId(), stage, endsAt, now) == 0) return;
        events.publishEvent(
                new PlanEndingEvent(
                        noticeId, found.getUserId(), found.getPlan().getName(), endsAt, lastDay));
    }
}
