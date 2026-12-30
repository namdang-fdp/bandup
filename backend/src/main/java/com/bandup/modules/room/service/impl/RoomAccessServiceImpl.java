package com.bandup.modules.room.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.community.api.CommunityApi;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.enumType.RoomPrivacy;
import com.bandup.modules.room.exception.RoomError;
import com.bandup.modules.room.policy.RoomSwitchPolicy;
import com.bandup.modules.room.repository.RoomInviteRepository;
import com.bandup.modules.room.repository.RoomMemberRepository;
import com.bandup.modules.room.repository.RoomRepository;
import com.bandup.modules.room.service.RoomAccessService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomAccessServiceImpl implements RoomAccessService {
    RoomRepository rooms;
    RoomMemberRepository members;
    RoomInviteRepository invites;
    CommunityApi community;
    RoomSwitchPolicy switches;

    @Override
    @Transactional(readOnly = true)
    public Room joined(UUID actorId, UUID roomId) {
        return check(rooms.findById(roomId).filter(Room::isStudy), actorId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Room joinedLocked(UUID actorId, UUID roomId) {
        return check(rooms.findLockedById(roomId).filter(Room::isStudy), actorId);
    }

    @Override
    @Transactional(readOnly = true)
    public Room inside(UUID actorId, UUID roomId) {
        return check(rooms.findById(roomId).filter(room -> stands(actorId, room)), actorId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Room insideLocked(UUID actorId, UUID roomId) {
        return check(rooms.findLockedById(roomId).filter(room -> stands(actorId, room)), actorId);
    }

    /** The controllers ask for rooms; the alley can be closed while rooms are open. */
    private boolean stands(UUID actorId, Room room) {
        return room.isStudy() || switches.alley(actorId);
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Room hosted(UUID actorId, UUID roomId) {
        var room = joinedLocked(actorId, roomId);
        if (!room.getHostId().equals(actorId)) throw new ApiException(RoomError.NOT_HOST, null);
        return room;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public Room known(UUID actorId, UUID roomId) {
        return rooms.findLockedById(roomId)
                .filter(Room::isOpen)
                .filter(Room::isStudy)
                .filter(room ->
                        members.findActive(roomId, actorId).isPresent() || finds(actorId, room))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private boolean finds(UUID actorId, Room room) {
        if (community.blocked(actorId).contains(room.getHostId())) return false;
        return room.getPrivacy() == RoomPrivacy.PUBLIC
                || room.getPrivacy() == RoomPrivacy.FRIENDS
                        && community.friends(actorId).contains(room.getHostId())
                || invites.existsByRoomIdAndUserIdAndExpiresAtAfter(
                        room.getId(), actorId, Instant.now());
    }

    private Room check(Optional<Room> room, UUID actorId) {
        return room.filter(Room::isOpen)
                .filter(found -> members.findActive(found.getId(), actorId).isPresent())
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
