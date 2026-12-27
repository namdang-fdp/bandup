package com.bandup.modules.control.service;

import com.bandup.modules.control.dto.request.AnnounceRequest;
import com.bandup.modules.control.dto.response.AnnouncementResponse;

import java.util.UUID;

public interface AnnouncementService {
    /** Null without one. */
    AnnouncementResponse current();

    /** Replaces the one before. */
    AnnouncementResponse announce(UUID actorId, AnnounceRequest request);

    void withdraw(UUID actorId);
}
