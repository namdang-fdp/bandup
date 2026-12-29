package com.bandup.modules.practice.listening.job;

import com.bandup.modules.practice.listening.service.ClipService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

/**
 * Finds new, changed and withdrawn listening material, so tests from before this job get in too.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ClipReconcileJob {
    ClipService clips;

    /** No retries: the next run does the same. */
    @Recurring(
            id = "practice.reconcile-clips",
            interval = "${bandup.listening.reconcile-interval:PT5M}")
    @Job(name = "Compare listening clips with content", retries = 0)
    public void run() {
        try {
            clips.compareWithContent();
        } finally {
            try {
                clips.enqueueWaiting();
            } finally {
                clips.enqueueUntranslated();
            }
        }
    }
}
