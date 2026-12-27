package com.bandup.modules.monitor.job;

import com.bandup.modules.monitor.service.TrafficService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrafficKeepJob {
    TrafficService traffic;

    @Recurring(id = "monitor.keep", interval = "PT1H")
    @Job(name = "Close finished days and forget old traffic")
    public void keep() {
        traffic.keep(Instant.now());
    }
}
