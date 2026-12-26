package com.bandup.modules.room.mapper;

import com.bandup.modules.room.dto.response.MessageResponse;
import com.bandup.modules.room.entity.RoomMessage;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface MessageMapper {
    @Mapping(target = "id", source = "message.id")
    @Mapping(target = "displayName", source = "displayName")
    @Mapping(target = "content", source = "message.content")
    MessageResponse toResponse(
            RoomMessage message,
            String displayName,
            MessageResponse.Quote replyTo,
            List<MessageResponse.Reaction> reactions);
}
