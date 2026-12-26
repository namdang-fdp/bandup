package com.bandup.modules.room.policy;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/** Asked by {@code @PreAuthorize} on every room controller. */
@Component
@EnableConfigurationProperties(RoomPolicy.class)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RoomSwitchPolicy {
    RoomPolicy policy;

    public boolean open() {
        return policy.enabled();
    }
}
