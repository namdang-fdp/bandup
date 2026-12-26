package com.bandup.infrastructure.realtime;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Limits of the socket.
 *
 * @param sockets how many one person may keep open; one more closes the oldest
 * @param beat how often the server speaks, so both sides notice a dead line
 * @param silence how long a client may say nothing before the line counts as dead
 * @param grace how long somebody stays present after losing the last line
 * @param recheck how often the session and the right to each topic are checked again
 */
@ConfigurationProperties("bandup.realtime")
public record RealtimeProperties(
        boolean enabled,
        int sockets,
        Duration beat,
        Duration silence,
        Duration grace,
        Duration recheck) {}
