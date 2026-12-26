package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.service.RoomAccessService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomAccessServiceImpl implements RoomAccessService {
    RoomRepository rooms;
    RoomMemberRepository members;

    @Override
    @Transactional(readOnly = true)
    public Room joined(UUID actorId, UUID roomId) {
        return check(rooms.findById(roomId), actorId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Room joinedLocked(UUID actorId, UUID roomId) {
        return check(rooms.findLockedById(roomId), actorId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Room hosted(UUID actorId, UUID roomId) {
        var room = joinedLocked(actorId, roomId);
        if (!room.getHostId().equals(actorId)) throw new ApiException(RoomError.NOT_HOST, null);
        return room;
    }

    private Room check(Optional<Room> room, UUID actorId) {
        return room.filter(Room::isOpen)
                .filter(found -> members.findActive(found.getId(), actorId).isPresent())
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
