package com.bandup.infrastructure.job;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.states.FailedState;
import org.jobrunr.jobs.states.StateName;
import org.jobrunr.storage.JobNotFoundException;
import org.jobrunr.storage.StorageProvider;
import org.jobrunr.storage.navigation.AmountRequest;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** What an administrator sees of the background work, and may do about it. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class JobBoard {
    private static final int MOST = 50;

    StorageProvider storage;

    public record Counts(long waiting, long running, long failed, long succeeded) {}

    /**
     * Work that JobRunr gave up on.
     *
     * @param error the type only: a message could quote what somebody wrote
     */
    public record FailedJob(UUID id, String name, String error, Instant failedAt) {}

    public Counts counts() {
        var stats = storage.getJobStats();
        return new Counts(
                stats.getEnqueued() + stats.getScheduled(),
                stats.getProcessing(),
                stats.getFailed(),
                stats.getAllTimeSucceeded());
    }

    /** The latest first. */
    public List<FailedJob> failed() {
        return storage
                .getJobList(StateName.FAILED, new AmountRequest("updatedAt:DESC", MOST))
                .stream()
                .map(job ->
                        new FailedJob(
                                job.getId(),
                                job.getJobName(),
                                job.getLastJobStateOfType(FailedState.class)
                                        .map(FailedState::getExceptionType)
                                        .map(type -> type.substring(type.lastIndexOf('.') + 1))
                                        .orElse(null),
                                job.getUpdatedAt()))
                .toList();
    }

    /** False when there is no such failed job, for example because somebody was faster. */
    public boolean retry(UUID id) {
        return change(id, true);
    }

    /** As {@link #retry}. The work itself stays undone. */
    public boolean dismiss(UUID id) {
        return change(id, false);
    }

    private boolean change(UUID id, boolean again) {
        try {
            var job = storage.getJobById(id);
            if (!job.hasState(StateName.FAILED)) return false;
            if (again) job.enqueue();
            else job.delete("Dismissed by an administrator");
            storage.save(job);
            return true;
        } catch (JobNotFoundException e) {
            return false;
        }
    }
}
