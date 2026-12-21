package com.bandup.infrastructure.job;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Retries event publications whose listener failed, without waiting for a restart. After {@link
 * #MAX_ATTEMPTS} it stops: the publication stays FAILED in {@code platform.event_publication} for
 * an operator. Modulith's abandon policy is not used because its JDBC store cannot record ABANDONED
 * and completes the publication instead, which {@code completion-mode: delete} erases.
 */
@Component
public class PublicationResubmitJob {
    static final int MAX_ATTEMPTS = 5;

    private final FailedEventPublications publications;
    private final Duration minAge;

    PublicationResubmitJob(
            FailedEventPublications publications,
            @Value("${bandup.events.resubmit.min-age:PT10M}") Duration minAge) {
        this.publications = publications;
        this.minAge = minAge;
    }

    @Recurring(
            id = "platform.resubmit-event-publications",
            interval = "${bandup.events.resubmit.interval:PT5M}")
    @Job(name = "Resubmit failed event publications")
    public void resubmit() {
        publications.resubmit(
                ResubmissionOptions.defaults()
                        .withMinAge(minAge)
                        .withFilter(p -> p.getCompletionAttempts() < MAX_ATTEMPTS));
    }
}
