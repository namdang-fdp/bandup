package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.infrastructure.realtime.RealtimeChannel;
import com.bandup.modules.practice.speaking.repository.SpeakingSessionRepository;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;

import java.util.Set;
import java.util.UUID;

/** The page of somebody who waits listens here, so that a lost connection is noticed. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SpeakingQueueChannelServiceImpl implements RealtimeChannel {
    SpeakingSessionRepository sessions;
    SpeakingQueueService queue;

    @Override
    public String name() {
        return SpeakingQueueServiceImpl.CHANNEL;
    }

    @Override
    public boolean mayJoin(UUID userId, UUID id) {
        return sessions.existsByIdAndUserId(id, userId);
    }

    @Override
    public void present(UUID userId, UUID id, boolean present) {
        queue.notePresence(id, userId);
    }

    /** Everything a learner does here goes over HTTP. */
    @Override
    public void received(UUID userId, UUID id, String type, JsonNode frame) {}

    @Override
    public void alive(UUID userId, Set<UUID> ids, boolean active) {}
}
