package com.bandup.modules.town.repository;

import com.bandup.modules.town.entity.TomVisit;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TomVisitRepository extends JpaRepository<TomVisit, TomVisit.Key> {
    List<TomVisit> findByUserIdAndDayGreaterThanEqual(UUID userId, LocalDate from);

    @Modifying
    @Query(
            """
            INSERT INTO TomVisit (userId, day)
            VALUES (:userId, :day)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(UUID userId, LocalDate day);

    /** Two lines at the same moment follow each other, so only one of them is the last. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TomVisit> findLockedByUserIdAndDay(UUID userId, LocalDate day);
}
