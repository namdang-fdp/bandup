package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomInvite;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface RoomInviteRepository extends JpaRepository<RoomInvite, RoomInvite.Key> {
    boolean existsByRoomIdAndUserIdAndExpiresAtAfter(UUID roomId, UUID userId, Instant now);

    int countByRoomIdAndExpiresAtAfter(UUID roomId, Instant now);

    @Query(
            "SELECT i.userId FROM RoomInvite i WHERE i.roomId = :roomId AND i.expiresAt > :now ORDER BY i.createdAt DESC")
    List<UUID> findInvited(UUID roomId, Instant now);

    @Modifying
    @Query("DELETE FROM RoomInvite i WHERE i.expiresAt < :now")
    int deleteExpired(Instant now);
}
