package com.bandup.modules.monitor.service.impl;

import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.monitor.dto.response.PulseResponse;
import com.bandup.modules.monitor.entity.Visit;
import com.bandup.modules.monitor.policy.PagePolicy;
import com.bandup.modules.monitor.policy.VietnamPolicy;
import com.bandup.modules.monitor.repository.UserDayRepository;
import com.bandup.modules.monitor.repository.VisitRepository;
import com.bandup.modules.monitor.service.PulseService;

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
public class PulseServiceImpl implements PulseService {
    /** Pages report every 20 seconds. Longer than this without one, and they were closed. */
    private static final Duration GONE = Duration.ofMinutes(1);

    VisitRepository visits;
    UserDayRepository days;
    ControlApi control;

    @Override
    @Transactional
    public PulseResponse pulse(UUID userId, String page, boolean manager) {
        // Who runs the site is not one of the people it counts.
        if (!manager) keep(userId, page);
        return new PulseResponse(
                control.openTo(userId),
                control.announcement()
                        .map(notice ->
                                new PulseResponse.Notice(
                                        notice.id(),
                                        notice.text(),
                                        notice.textEn(),
                                        notice.endsAt()))
                        .orElse(null));
    }

    private void keep(UUID userId, String page) {
        var now = Instant.now();
        var gone = now.minus(GONE);
        String clean = PagePolicy.clean(page);
        var visit =
                visits.findFirstByUserIdAndPageAndSeenAtAfterOrderBySeenAtDesc(userId, clean, gone)
                        .orElseGet(() -> {
                            var opened = new Visit();
                            opened.setUserId(userId);
                            opened.setPage(clean);
                            opened.setStartedAt(now);
                            return opened;
                        });
        visit.setSeenAt(now);
        visits.save(visit);
        var today = VietnamPolicy.day(now);
        days.insertIfAbsent(today, userId, now);
        days.touch(today, userId, now, gone);
    }
}
