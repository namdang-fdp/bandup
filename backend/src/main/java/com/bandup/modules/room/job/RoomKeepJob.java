package com.bandup.modules.room.job;

import com.bandup.modules.room.service.AlleyService;
import com.bandup.modules.room.service.CallBudgetService;
import com.bandup.modules.room.service.PlanService;
import com.bandup.modules.room.service.ReportService;
import com.bandup.modules.room.service.RoomService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Housekeeping of the rooms. The next run is the retry. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomKeepJob {
    RoomService rooms;
    AlleyService alleys;
    CallBudgetService calls;
    PlanService plans;
    ReportService reports;

    @Recurring(id = "room.keep", interval = "${bandup.room.keep-interval}")
    @Job(name = "Keep study rooms tidy", retries = 0)
    public void run() {
        rooms.keep(Instant.now());
        alleys.keep(Instant.now());
        calls.keep(Instant.now());
        plans.keep(Instant.now());
        reports.keep(Instant.now());
    }
}
