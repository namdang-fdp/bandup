package com.bandup.modules.room.policy;

import com.bandup.infrastructure.video.VideoProvider;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/** Asked by {@code @PreAuthorize} on every room controller. */
@Component
@EnableConfigurationProperties({RoomPolicy.class, CallPolicy.class})
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomSwitchPolicy {
    RoomPolicy policy;
    CallPolicy calls;
    VideoProvider video;

    public boolean open() {
        return policy.enabled();
    }

    /** Switched on is not enough, somebody also has to forward the media. */
    public boolean calling() {
        return open() && calls.enabled() && video.available();
    }
}
