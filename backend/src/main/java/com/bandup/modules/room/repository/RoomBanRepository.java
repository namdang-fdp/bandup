package com.bandup.modules.room.repository;

import com.bandup.modules.room.entity.RoomBan;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RoomBanRepository extends JpaRepository<RoomBan, RoomBan.Key> {
    List<RoomBan> findByRoomIdOrderByCreatedAtDesc(UUID roomId);
}
