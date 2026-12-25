package com.bandup.modules.community.service.impl;

import com.bandup.modules.community.repository.BlockRepository;
import com.bandup.modules.identity.api.PageGuard;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.UUID;

/** Apart from FriendServiceImpl, which needs the module that asks this. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PageGuardServiceImpl implements PageGuard {
    BlockRepository blocks;

    @Override
    public boolean blocks(UUID ownerId, UUID readerId) {
        return blocks.existsByBlockerIdAndBlockedId(ownerId, readerId);
    }
}
