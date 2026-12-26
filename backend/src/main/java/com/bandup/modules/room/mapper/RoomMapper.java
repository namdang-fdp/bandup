package com.bandup.modules.room.mapper;

import com.bandup.modules.identity.api.dto.LearnerCard;
import com.bandup.modules.room.dto.response.RoomCardResponse;
import com.bandup.modules.room.dto.response.RoomPersonResponse;
import com.bandup.modules.room.dto.response.RoomResponse;
import com.bandup.modules.room.entity.Room;
import com.bandup.modules.room.enumType.RoomActivity;
import com.bandup.modules.room.enumType.RoomRole;
import com.bandup.modules.room.enumType.TimerPhase;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.time.Instant;

@Mapper(componentModel = "spring")
public interface RoomMapper {
    RoomResponse toResponse(Room room, boolean host);

    RoomCardResponse toCard(
            Room room,
            String hostName,
            int members,
            int present,
            boolean joined,
            int unread,
            int focusMinutes,
            int breakMinutes,
            TimerPhase phase,
            Instant phaseEndsAt,
            Instant nextPlanAt);

    @Mapping(target = "userId", source = "card.id")
    @Mapping(target = "avatarUrl", expression = "java(card.visible() ? card.avatarUrl() : null)")
    @Mapping(target = "handle", expression = "java(card.visible() ? card.handle() : null)")
    RoomPersonResponse toPerson(
            LearnerCard card, RoomRole role, boolean present, RoomActivity activity, boolean me);
}
