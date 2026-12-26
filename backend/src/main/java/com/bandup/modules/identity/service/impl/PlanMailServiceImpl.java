package com.bandup.modules.identity.service.impl;

import com.bandup.modules.identity.repository.PlanMailRepository;
import com.bandup.modules.identity.service.PlanMailService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlanMailServiceImpl implements PlanMailService {
    PlanMailRepository mails;

    // Its own transaction: the listener's would still be open when the job is enqueued.
    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(
            UUID noticeId, UUID userId, String planName, Instant endsAt, boolean lastDay) {
        mails.insertIfAbsent(noticeId, userId, planName, endsAt, lastDay, Instant.now());
    }
}
