package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.LeagueWeek;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Optional;

public interface LeagueWeekRepository extends JpaRepository<LeagueWeek, LocalDate> {
    /** Does nothing while any week is open. */
    @Modifying
    @Query("INSERT INTO LeagueWeek (monday) VALUES (:monday) ON CONFLICT DO NOTHING")
    int openIfNone(LocalDate monday);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM LeagueWeek w WHERE w.closedAt IS NULL")
    Optional<LeagueWeek> findLockedOpen();

    Optional<LeagueWeek> findByClosedAtIsNull();
}
