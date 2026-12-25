package com.bandup.modules.analytics.repository;

import com.bandup.modules.analytics.entity.AttemptEvent;
import com.bandup.modules.analytics.enumType.EventType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface AttemptEventRepository extends JpaRepository<AttemptEvent, UUID> {
    long countByAttemptId(UUID attemptId);

    @Query("SELECT e.id FROM AttemptEvent e WHERE e.id IN :ids")
    Set<UUID> findKnownIds(Collection<UUID> ids);

    List<AttemptEvent> findByAttemptIdAndEventTypeNot(UUID attemptId, EventType type);
}
