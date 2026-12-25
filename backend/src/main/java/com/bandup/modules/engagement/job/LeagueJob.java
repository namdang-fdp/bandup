package com.bandup.modules.engagement.job;

import com.bandup.modules.engagement.service.LeagueService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Ends the league week. The next run is the retry, also for a week that ended long ago. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LeagueJob {
    LeagueService league;

    @Recurring(id = "engagement.league", interval = "${bandup.league.interval}")
    @Job(name = "Settle the weekly league", retries = 0)
    public void run() {
        league.settle(Instant.now());
    }
}
