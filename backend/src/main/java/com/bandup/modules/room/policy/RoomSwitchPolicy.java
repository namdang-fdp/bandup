package com.bandup.modules.room.policy;

import com.bandup.infrastructure.video.VideoProvider;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Asked by {@code @PreAuthorize} on every room controller, and when somebody listens to a room. */
@Component
@EnableConfigurationProperties({RoomPolicy.class, CallPolicy.class, AlleyPolicy.class})
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomSwitchPolicy {
    ControlApi control;
    VideoProvider video;

    public boolean open(UUID userId) {
        return control.open(ControlApi.ROOMS, userId);
    }

    /** The alley with other people in it. Closed, everybody walks alone. */
    public boolean alley(UUID userId) {
        return control.open(ControlApi.ALLEY, userId);
    }

    /** Switched on is not enough, somebody also has to forward the media. */
    public boolean calling(UUID userId) {
        return video.available() && control.open(ControlApi.CALLS, userId);
    }
}
