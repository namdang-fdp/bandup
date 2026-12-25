package com.bandup.modules.engagement.repository;

import com.bandup.modules.engagement.entity.LeaguePlace;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LeaguePlaceRepository extends JpaRepository<LeaguePlace, LeaguePlace.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO LeaguePlace (userId, monday, groupNo) VALUES (:userId, :monday, :groupNo)
            """)
    int add(UUID userId, LocalDate monday, int groupNo);

    @Modifying
    @Query("DELETE FROM LeaguePlace p WHERE p.userId = :userId AND p.monday = :monday")
    int remove(UUID userId, LocalDate monday);

    Optional<LeaguePlace> findByUserIdAndMonday(UUID userId, LocalDate monday);

    boolean existsByMonday(LocalDate monday);

    List<LeaguePlace> findByMonday(LocalDate monday);

    List<LeaguePlace> findByMondayAndGroupNo(LocalDate monday, int groupNo);
}
