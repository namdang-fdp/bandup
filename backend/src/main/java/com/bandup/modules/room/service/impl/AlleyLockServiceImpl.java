package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.policy.AlleyPolicy;
import com.bandup.modules.room.repository.CallLockRepository;
import com.bandup.modules.room.repository.RoomReportRepository;
import com.bandup.modules.room.service.AlleyLockService;
import com.bandup.modules.room.service.CallExitService;
import com.bandup.modules.room.service.RoomLiveService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AlleyLockServiceImpl implements AlleyLockService {
    CallLockRepository locks;
    RoomReportRepository reports;
    CallExitService exits;
    RoomLiveService live;
    AlleyPolicy policy;

    @Override
    @Transactional(readOnly = true)
    public boolean isLocked(UUID userId) {
        return locks.isAutomatic(userId);
    }

    @Override
    @Transactional(readOnly = true)
    public void requireOpen(UUID userId) {
        if (isLocked(userId)) throw new ApiException(RoomError.ALLEY_LOCKED, null);
    }

    @Override
    @Transactional
    public void review(UUID userId) {
        var now = Instant.now();
        if (reports.countAlleyReporters(userId, now.minus(policy.reported())) < policy.reporters())
            return;
        // An administrator's own lock takes more away already.
        if (locks.lockByReports(userId, now) == 0) return;
        exits.silence(userId);
        tell(userId, true);
    }

    @Override
    @Transactional
    public void settle(UUID userId) {
        reports.flush();
        if (!reports.isWaiting(userId)) lift(userId);
    }

    @Override
    @Transactional
    public void lift(UUID userId) {
        if (locks.lift(userId) > 0) tell(userId, false);
    }

    private void tell(UUID userId, boolean locked) {
        live.tell(userId, "alley-locked", Map.of("locked", locked));
    }
}
