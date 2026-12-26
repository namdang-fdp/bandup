package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.CallMinutes;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.UUID;

public interface CallMinutesRepository extends JpaRepository<CallMinutes, CallMinutes.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO CallMinutes (userId, day, minutes) VALUES (:userId, :day, 1)
            ON CONFLICT (userId, day) DO UPDATE SET minutes = minutes + 1
            """)
    void addOne(UUID userId, LocalDate day);

    @Modifying
    @Query("DELETE FROM CallMinutes m WHERE m.day < :before")
    int deleteOld(LocalDate before);
}
