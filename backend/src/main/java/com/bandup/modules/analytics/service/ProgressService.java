package com.bandup.modules.analytics.service;

import com.bandup.modules.analytics.dto.request.ReadProgressRequest;
import com.bandup.modules.analytics.dto.response.ProgressResponse;

import java.util.UUID;

public interface ProgressService {
    ProgressResponse get(UUID actorId, ReadProgressRequest request);
}
