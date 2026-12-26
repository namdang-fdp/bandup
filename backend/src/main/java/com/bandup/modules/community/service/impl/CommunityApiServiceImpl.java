package com.bandup.modules.community.service.impl;

import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.community.repository.BlockRepository;
import com.bandup.modules.community.repository.FriendshipRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CommunityApiServiceImpl implements CommunityApi {
    FriendshipRepository friendships;
    BlockRepository blocks;

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> friends(UUID userId) {
        return friendships.findAccepted(userId).stream()
                .map(pair -> pair.other(userId))
                .collect(Collectors.toSet());
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> blocked(UUID userId) {
        var both = new HashSet<>(blocks.blockedBy(userId));
        both.addAll(blocks.blockersOf(userId));
        return both;
    }
}
