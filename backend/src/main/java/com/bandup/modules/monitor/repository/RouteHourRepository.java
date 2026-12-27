package com.bandup.modules.monitor.repository;

import com.bandup.modules.monitor.entity.RouteHour;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;

public interface RouteHourRepository extends JpaRepository<RouteHour, RouteHour.Key> {
    List<RouteHour> findByHourGreaterThanEqualAndHourLessThan(Instant from, Instant to);

    @Modifying
    @Query("DELETE FROM RouteHour r WHERE r.hour < :before")
    void deleteOld(Instant before);
}
