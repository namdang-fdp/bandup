package com.bandup.modules.intake.job;

import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.enumType.ActionStatus;
import com.bandup.modules.intake.enumType.ItemState;
import com.bandup.modules.intake.repository.IntakeItemRepository;
import com.bandup.modules.intake.repository.PackageActionRepository;
import com.bandup.modules.intake.service.PackageReviewService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.jobrunr.scheduling.JobScheduler;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Queues packages whose job is lost, ends actions that stopped, and forgets the JSON nobody needs
 * any more.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PackageUpkeepJob {
    private static final Duration LOST = Duration.ofMinutes(10);
    private static final Duration STUCK = Duration.ofMinutes(30);
    private static final Duration GIVE_UP = Duration.ofDays(1);
    private static final Duration DATA_AGE = Duration.ofDays(30);

    IntakeItemRepository items;
    PackageActionRepository actions;
    PackageReviewService reviews;
    JobScheduler jobs;

    @Recurring(id = "intake.keep-up", interval = "${bandup.intake.upkeep-interval:PT5M}")
    @Job(name = "Queue lost packages and forget old data")
    public void run() {
        var now = Instant.now();
        for (var id : items.findPendingBefore(now.minus(GIVE_UP)))
            items.finish(
                    id,
                    ItemState.REJECTED,
                    List.of(new IntakeFinding(true, "NOT_PROCESSED", null, null, null, null, null)),
                    null,
                    now);
        for (var id : items.findPackagesWaitingSince(now.minus(LOST))) {
            items.touch(id, now);
            // Without a stable id: JobRunr would ignore one it has already seen.
            jobs.<PackageJob>enqueue(job -> job.run(id));
        }
        for (var id : actions.findStuckSince(now.minus(STUCK)))
            reviews.end(id, ActionStatus.FAILED);
        items.forgetData(now.minus(DATA_AGE));
    }
}
