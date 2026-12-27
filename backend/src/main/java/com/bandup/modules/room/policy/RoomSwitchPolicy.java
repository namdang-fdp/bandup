package com.bandup.modules.room.policy;

import com.bandup.infrastructure.realtime.RealtimeDoor;
import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Asked by {@code @PreAuthorize} on every room controller, and before a socket opens. */
@Component
@EnableConfigurationProperties({RoomPolicy.class, CallPolicy.class})
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomSwitchPolicy implements RealtimeDoor {
    ControlApi control;
    VideoProvider video;

    @Override
    public boolean open(UUID userId) {
        return control.open(ControlApi.ROOMS, userId);
    }

    /** Switched on is not enough, somebody also has to forward the media. */
    public boolean calling(UUID userId) {
        return video.available() && control.open(ControlApi.CALLS, userId);
    }
}
