package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.engagement.api.EngagementApi;
import com.bandup.modules.engagement.repository.DailyActivityRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class EngagementApiServiceImpl implements EngagementApi {
    DailyActivityRepository days;

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> learned(Collection<UUID> userIds) {
        return days.findActive(userIds);
    }
}
