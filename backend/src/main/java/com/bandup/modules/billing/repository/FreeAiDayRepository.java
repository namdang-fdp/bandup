package com.bandup.modules.billing.repository;

import com.bandup.modules.billing.entity.FreeAiDay;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;

public interface FreeAiDayRepository extends JpaRepository<FreeAiDay, FreeAiDay.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO FreeAiDay (day, featureCode, usedCount)
            VALUES (:day, :featureCode, 0)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(LocalDate day, String featureCode);

    /** Returns 0 when the day is sold out. */
    @Modifying
    @Query(
            """
            UPDATE FreeAiDay d
            SET d.usedCount = d.usedCount + 1
            WHERE d.day = :day AND d.featureCode = :featureCode AND d.usedCount < :limit
            """)
    int take(LocalDate day, String featureCode, int limit);
}
