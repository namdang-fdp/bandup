package com.bandup.modules.practice.mockexam.job;

import com.bandup.modules.practice.mockexam.policy.ExamClockPolicy;
import com.bandup.modules.practice.mockexam.repository.MockExamRunRepository;
import com.bandup.modules.practice.mockexam.service.MockExamService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Hands in what learners left behind, for example with a closed browser. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MockExamClockJob {
    private static final int PAGE = 200;

    MockExamRunRepository runs;
    MockExamService exams;

    /** No retries: the next run does the same. */
    @Recurring(
            id = "practice.close-overdue-exams",
            interval = "${bandup.mock-exam.clock-interval:PT1M}")
    @Job(name = "Close mock exam parts whose time is up", retries = 0)
    public void run() {
        var due = Instant.now().minus(ExamClockPolicy.GRACE);
        for (var id : runs.findOverdue(due, Limit.of(PAGE)))
            try {
                exams.closeOverdue(id);
            } catch (RuntimeException e) {
                // One broken exam must not keep the others open.
                log.error("Could not close the mock exam {}", id, e);
            }
    }
}
