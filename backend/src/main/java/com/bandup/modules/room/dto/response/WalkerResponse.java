package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.dto.request.WalkRequest;
import com.bandup.modules.room.enumType.AlleyPlace;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

/** One person in a people frame. With {@code gone} the rest is left out. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record WalkerResponse(
        UUID id,
        AlleyPlace place,
        Double x,
        Double z,
        Double face,
        Double pace,
        Double air,
        Boolean seat,
        Boolean gone) {
    public static WalkerResponse of(UUID id, WalkRequest at) {
        return new WalkerResponse(
                id,
                at.place(),
                round(at.x()),
                round(at.z()),
                round(at.face()),
                round(at.pace()),
                round(at.air()),
                at.seat(),
                null);
    }

    public static WalkerResponse gone(UUID id) {
        return new WalkerResponse(id, null, null, null, null, null, null, null, true);
    }

    /** Centimetres are enough, and the frame is half as long. */
    private static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }
}
