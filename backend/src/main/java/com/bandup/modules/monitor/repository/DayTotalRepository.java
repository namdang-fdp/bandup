package com.bandup.modules.monitor.repository;

import com.bandup.modules.monitor.entity.DayTotal;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DayTotalRepository extends JpaRepository<DayTotal, LocalDate> {
    List<DayTotal> findByDayBetween(LocalDate from, LocalDate to);

    Optional<DayTotal> findFirstByOrderByDayDesc();

    /** Bytes on disk of the whole database. */
    @Query("SELECT FUNCTION('pg_database_size', FUNCTION('current_database'))")
    Long databaseBytes();
}
