package com.bandup.modules.control.service;

import com.bandup.modules.control.dto.response.AdminActionResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

public interface ActionService {
    void record(UUID actorId, String action, UUID targetId, String detail);

    Page<AdminActionResponse> list(UUID targetId, int page, int size);
}
