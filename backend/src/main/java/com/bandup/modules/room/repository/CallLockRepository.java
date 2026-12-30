package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallLock;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface CallLockRepository extends JpaRepository<CallLock, UUID> {
    /** Two reports at the same moment set one lock. */
    @Modifying
    @Query(
            value =
                    """
                    INSERT INTO room.call_lock (user_id, locked_by, created_at)
                    VALUES (:userId, NULL, :now) ON CONFLICT DO NOTHING
                    """,
            nativeQuery = true)
    int lockByReports(UUID userId, Instant now);

    @Query("SELECT count(l) > 0 FROM CallLock l WHERE l.userId = :userId AND l.lockedBy IS NULL")
    boolean isAutomatic(UUID userId);

    @Modifying
    @Query("DELETE FROM CallLock l WHERE l.userId = :userId AND l.lockedBy IS NULL")
    int lift(UUID userId);
}
