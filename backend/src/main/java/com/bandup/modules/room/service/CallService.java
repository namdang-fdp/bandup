package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.CloseMediaRequest;
import com.bandup.modules.room.dto.request.PublishRequest;
import com.bandup.modules.room.dto.request.SdpRequest;
import com.bandup.modules.room.dto.request.SeatRequest;
import com.bandup.modules.room.dto.request.SubscribeRequest;
import com.bandup.modules.room.dto.request.ViewQualityRequest;
import com.bandup.modules.room.dto.response.CallResponse;
import com.bandup.modules.room.dto.response.CallSeatResponse;
import com.bandup.modules.room.dto.response.CloseMediaResponse;
import com.bandup.modules.room.dto.response.PublishResponse;
import com.bandup.modules.room.dto.response.SubscribeResponse;
import com.bandup.modules.room.dto.response.ViewQualityResponse;
import com.bandup.modules.room.enumType.CallSource;

import java.util.UUID;

/**
 * The call of a room. A page says what it wants to send or get; which line of the provider that is
 * gets decided here.
 */
public interface CallService {
    CallResponse get(UUID actorId, UUID roomId);

    CallSeatResponse enter(UUID actorId, UUID roomId, String cookie);

    void leave(SeatRequest seat);

    void beat(SeatRequest seat);

    PublishResponse publish(SeatRequest seat, PublishRequest request);

    /** The first time it also says that media flows, so others may ask for it. */
    void setMuted(SeatRequest seat, UUID trackId, boolean muted);

    SubscribeResponse subscribe(SeatRequest seat, SubscribeRequest request);

    void answer(SeatRequest seat, SdpRequest request);

    ViewQualityResponse setQuality(SeatRequest seat, ViewQualityRequest request);

    CloseMediaResponse close(SeatRequest seat, CloseMediaRequest request);

    /** Only the host. The person may turn it on again. */
    void silence(UUID actorId, UUID roomId, UUID userId, CallSource source);

    void hide(UUID actorId, UUID roomId, UUID userId);

    void show(UUID actorId, UUID roomId, UUID userId);
}
