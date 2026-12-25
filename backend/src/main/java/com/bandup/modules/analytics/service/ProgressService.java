package com.bandup.modules.analytics.service;

import com.bandup.modules.analytics.dto.request.ReadProgressRequest;
import com.bandup.modules.analytics.dto.request.ReportScoresRequest;
import com.bandup.modules.analytics.dto.response.ProgressResponse;

import java.util.UUID;

public interface ProgressService {
    ProgressResponse get(UUID actorId, ReadProgressRequest request);

    /** Scores of an earlier exam, in place of those the learner gave for it before. */
    void report(UUID actorId, ReportScoresRequest request);
}
