package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.dto.response.FailedJobResponse;
import com.bandup.modules.monitor.dto.response.SystemResponse;

import java.util.List;
import java.util.UUID;

public interface SystemService {
    SystemResponse get();

    List<FailedJobResponse> failedJobs();

    /** NOT_FOUND when it is not among the failed ones any more. */
    List<FailedJobResponse> retry(UUID actorId, UUID jobId);

    /** As above. The work stays undone. */
    List<FailedJobResponse> dismiss(UUID actorId, UUID jobId);
}
