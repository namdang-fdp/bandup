package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomBan;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface RoomBanRepository extends JpaRepository<RoomBan, RoomBan.Key> {
    @Query("SELECT b.roomId FROM RoomBan b WHERE b.userId = :userId")
    Set<UUID> findRooms(UUID userId);

    List<RoomBan> findByRoomIdOrderByCreatedAtDesc(UUID roomId);
}
