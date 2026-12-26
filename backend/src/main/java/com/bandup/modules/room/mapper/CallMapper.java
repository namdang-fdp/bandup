package com.bandup.modules.room.mapper;

import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.modules.room.dto.response.CallSeatResponse;
import com.bandup.modules.room.dto.response.CallTrackResponse;
import com.bandup.modules.room.dto.response.SubscribeResponse;
import com.bandup.modules.room.entity.CallTrack;
import com.bandup.modules.room.entity.CallView;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface CallMapper {
    CallTrackResponse toResponse(CallTrack track);

    SubscribeResponse.View toResponse(CallView view);

    CallSeatResponse.IceServer toResponse(VideoProvider.IceServer server);
}
