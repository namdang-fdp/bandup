package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.room.dto.request.ReportRequest;
import com.bandup.modules.room.entity.RoomReport;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomReportRepository;
import com.bandup.modules.room.service.AlleyLockService;
import com.bandup.modules.room.service.CallService;
import com.bandup.modules.room.service.MessageService;
import com.bandup.modules.room.service.ReportService;
import com.bandup.modules.room.service.RoomAccessService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReportServiceImpl implements ReportService {
    private static final RateLimit LIMIT = new RateLimit("room-report", 5, 10);
    private static final Duration KEPT = Duration.ofDays(90);

    RoomReportRepository reports;
    RoomMemberRepository members;
    RoomAccessService access;
    MessageService messages;
    CallService calls;
    AlleyLockService alleys;
    RateLimiter limiter;

    @Override
    @Transactional
    public void report(UUID actorId, UUID roomId, ReportRequest request) {
        boolean aboutRoom = request.userId() == null && request.messageId() == null;
        if (aboutRoom) access.known(actorId, roomId);
        // One after another, so a double click is one report.
        else access.insideLocked(actorId, roomId);
        var message =
                request.messageId() == null
                        ? null
                        : messages.readable(actorId, roomId, request.messageId());
        UUID userId = message == null ? request.userId() : message.getUserId();
        if (actorId.equals(userId) || userId != null && members.firstJoined(roomId, userId) == null)
            throw new ApiException(CommonError.NOT_FOUND, null);
        if (reports.isOpen(actorId, roomId, userId, request.messageId())) return;
        limiter.check(LIMIT, actorId);
        reports.saveAndFlush(
                new RoomReport(
                        actorId, roomId, userId, message, request.reason(), note(request.note())));
        if (request.userId() != null) calls.hide(actorId, roomId, userId);
        if (userId != null) alleys.review(userId);
    }

    private static String note(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    @Override
    @Transactional
    public void keep(Instant now) {
        reports.forget(now.minus(KEPT));
    }
}
