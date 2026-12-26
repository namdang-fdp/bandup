package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.MessageReaction;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface MessageReactionRepository
        extends JpaRepository<MessageReaction, MessageReaction.Key> {
    List<MessageReaction> findByMessageIdInOrderByCreatedAt(Collection<UUID> messageIds);

    void deleteByMessageId(UUID messageId);
}
