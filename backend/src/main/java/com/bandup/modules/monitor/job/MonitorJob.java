package com.bandup.modules.monitor.job;

import com.bandup.modules.monitor.service.AlertService;
import com.bandup.modules.monitor.service.CallCounterService;
import com.bandup.modules.monitor.service.HealthService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

/** Writes down what was counted and looks for what went wrong. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MonitorJob {
    CallCounterService calls;
    HealthService health;
    AlertService alerts;

    @Recurring(id = "monitor.watch", interval = "${bandup.monitor.interval}")
    @Job(name = "Write down calls and look for alerts", retries = 0)
    public void watch() {
        calls.flush();
        health.check();
        alerts.check();
        alerts.tell();
    }
}
