package com.bandup.modules.billing.job;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.repository.FeatureHoldRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Gives back uses whose request never reported an end, for example after a crash. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class HoldSweepJob {
    /** Longer than all retries of a JobRunr job together. */
    private static final Duration MAX_AGE = Duration.ofHours(48);

    FeatureHoldRepository holds;
    BillingApi billing;

    @Recurring(id = "billing.release-hanging-holds", interval = "PT1H")
    @Job(name = "Release hanging AI uses")
    public void release() {
        holds.findHeldBefore(Instant.now().minus(MAX_AGE)).forEach(billing::release);
    }
}
