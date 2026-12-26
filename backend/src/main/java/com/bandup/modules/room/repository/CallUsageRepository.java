package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallUsage;
import com.bandup.modules.room.enumType.CallKind;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;

public interface CallUsageRepository extends JpaRepository<CallUsage, CallUsage.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO CallUsage (hour, kind, bytes) VALUES (:hour, :kind, :bytes)
            ON CONFLICT (hour, kind) DO UPDATE SET bytes = bytes + excluded.bytes
            """)
    void add(Instant hour, CallKind kind, long bytes);

    @Query("SELECT coalesce(sum(u.bytes), 0) FROM CallUsage u WHERE u.hour >= :since")
    long sumSince(Instant since);
}
