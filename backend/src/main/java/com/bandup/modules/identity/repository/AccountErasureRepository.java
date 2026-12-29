package com.bandup.modules.identity.repository;

import com.bandup.modules.identity.entity.AccountErasure;
import com.bandup.modules.identity.enumType.ErasureStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccountErasureRepository extends JpaRepository<AccountErasure, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AccountErasure> findLockedById(UUID id);

    /** At most one is open. */
    Optional<AccountErasure> findByUserIdAndStatusIn(
            UUID userId, Collection<ErasureStatus> statuses);

    boolean existsByUserIdAndStatusIn(UUID userId, Collection<ErasureStatus> statuses);

    Optional<AccountErasure> findFirstByUserIdOrderByCreatedAtDescIdDesc(UUID userId);

    @Query(
            """
            SELECT e FROM AccountErasure e
            WHERE e.status IN (WAITING, RUNNING) AND e.startsAt <= :now
            ORDER BY e.startsAt
            """)
    List<AccountErasure> findDue(Instant now);

    List<AccountErasure> findByStatus(ErasureStatus status);

    @Transactional
    @Modifying
    @Query("DELETE FROM AccountErasure e WHERE e.finishedAt < :before")
    int deleteFinishedBefore(Instant before);
}
