package com.bandup.modules.monitor.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.alert.DiscordAdapter;
import com.bandup.infrastructure.job.JobBoard;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.monitor.dto.response.FailedJobResponse;
import com.bandup.modules.monitor.dto.response.SystemResponse;
import com.bandup.modules.monitor.repository.DayTotalRepository;
import com.bandup.modules.monitor.service.HealthService;
import com.bandup.modules.monitor.service.SystemService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.info.BuildProperties;
import org.springframework.stereotype.Service;

import java.lang.management.ManagementFactory;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SystemServiceImpl implements SystemService {
    HealthService health;
    JobBoard jobs;
    DiscordAdapter discord;
    DayTotalRepository database;
    ControlApi control;
    ObjectProvider<BuildProperties> build;

    Instant startedAt = Instant.ofEpochMilli(ManagementFactory.getRuntimeMXBean().getStartTime());

    @Override
    public SystemResponse get() {
        var counts = jobs.counts();
        var built = build.getIfAvailable();
        return new SystemResponse(
                startedAt,
                built == null ? null : built.getTime(),
                database.databaseBytes(),
                discord.configured(),
                health.latest().stream()
                        .map(check ->
                                new SystemResponse.Service(
                                        check.service(), check.state().name(), check.ms()))
                        .toList(),
                new SystemResponse.Jobs(
                        counts.waiting(), counts.running(), counts.failed(), counts.succeeded()));
    }

    @Override
    public List<FailedJobResponse> failedJobs() {
        return jobs.failed().stream()
                .map(job ->
                        new FailedJobResponse(job.id(), job.name(), job.error(), job.failedAt()))
                .toList();
    }

    @Override
    public List<FailedJobResponse> retry(UUID actorId, UUID jobId) {
        return done(jobs.retry(jobId), actorId, "JOB_RETRIED", jobId);
    }

    @Override
    public List<FailedJobResponse> dismiss(UUID actorId, UUID jobId) {
        return done(jobs.dismiss(jobId), actorId, "JOB_DISMISSED", jobId);
    }

    private List<FailedJobResponse> done(boolean found, UUID actorId, String action, UUID jobId) {
        if (!found) throw new ApiException(CommonError.NOT_FOUND, null);
        control.record(actorId, action, jobId, null);
        return failedJobs();
    }
}
