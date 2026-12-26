package com.bandup.modules.engagement.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.engagement.dto.request.ListNotificationsRequest;
import com.bandup.modules.engagement.dto.response.NotificationResponse;
import com.bandup.modules.engagement.enumType.NotificationType;
import com.bandup.modules.engagement.mapper.NotificationMapper;
import com.bandup.modules.engagement.repository.NotificationRepository;
import com.bandup.modules.engagement.service.NotificationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class NotificationServiceImpl implements NotificationService {
    /** The privacy page promises it. */
    private static final Duration KEPT = Duration.ofDays(90);

    NotificationRepository notifications;
    NotificationMapper mapper;

    @Override
    @Transactional
    public void addTest(
            UUID id,
            UUID authorId,
            NotificationType type,
            UUID testId,
            String title,
            String note,
            Instant occurredAt) {
        notifications.insertAboutTest(id, authorId, type, testId, title, note, occurredAt);
    }

    @Override
    @Transactional
    public void addPackage(
            UUID id,
            UUID senderId,
            NotificationType type,
            UUID packageId,
            String title,
            int itemCount,
            String note,
            Instant occurredAt) {
        notifications.insertAboutPackage(
                id, senderId, type, packageId, title, itemCount, note, occurredAt);
    }

    @Override
    @Transactional
    public void addPlanEnding(
            UUID id, UUID userId, String planName, Instant endsAt, Instant occurredAt) {
        notifications.insertAboutPlan(id, userId, planName, endsAt, occurredAt);
    }

    @Override
    @Transactional
    public void addInvitation(
            UUID id,
            UUID userId,
            UUID roomId,
            String roomName,
            String inviterName,
            Instant endsAt,
            Instant occurredAt) {
        notifications.insertInvitation(
                id, userId, roomId, roomName, inviterName, endsAt, occurredAt);
    }

    @Override
    @Transactional
    public void addStudyReminder(
            UUID id,
            UUID userId,
            UUID roomId,
            String roomName,
            String title,
            Instant startsAt,
            Instant occurredAt) {
        notifications.insertStudyReminder(
                id, userId, roomId, roomName, title, startsAt, occurredAt);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<NotificationResponse> list(UUID userId, ListNotificationsRequest request) {
        return notifications
                .findByUserIdOrderByOccurredAtDescIdDesc(
                        userId, PageRequest.of(request.page(), request.size()))
                .map(mapper::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public long unread(UUID userId) {
        return notifications.countByUserIdAndReadAtIsNull(userId);
    }

    @Override
    @Transactional
    public void markRead(UUID userId, UUID id) {
        if (!notifications.existsByIdAndUserId(id, userId))
            throw new ApiException(CommonError.NOT_FOUND, null);
        notifications.markRead(userId, id, Instant.now());
    }

    @Override
    @Transactional
    public void markAllRead(UUID userId) {
        notifications.markRead(userId, null, Instant.now());
    }

    @Override
    @Transactional
    public void clear(Instant now) {
        notifications.deleteBefore(now.minus(KEPT));
    }
}
