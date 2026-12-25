package com.bandup.modules.analytics.job;

import com.bandup.modules.analytics.repository.AttemptAnalysisRepository;
import com.bandup.modules.analytics.service.AnalysisService;
import com.bandup.modules.practice.api.PracticeApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Brings in submitted attempts that have no analysis: those from before BAND-26, and any whose
 * event got lost.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AnalysisCatchUpJob {
    private static final int PAGE = 500;

    PracticeApi practice;
    AttemptAnalysisRepository analyses;
    AnalysisService service;

    // shortcut: reads the ids of every submitted attempt each time, remember where it stopped once
    // there are hundreds of thousands.
    @Recurring(id = "analytics.catch-up", interval = "${bandup.analytics.catch-up-interval:PT1H}")
    @Job(name = "Analyse attempts that were missed")
    public void run() {
        UUID last = new UUID(0, 0);
        while (true) {
            var page = practice.submittedAttempts(last, PAGE);
            if (page.isEmpty()) return;
            var done = analyses.findComputedIds(page);
            for (var id : page) {
                if (done.contains(id)) continue;
                try {
                    service.refresh(id);
                } catch (RuntimeException e) {
                    // One bad attempt must not keep the others waiting.
                    log.warn("Attempt {} could not be analysed", id, e);
                }
            }
            last = page.getLast();
        }
    }
}
