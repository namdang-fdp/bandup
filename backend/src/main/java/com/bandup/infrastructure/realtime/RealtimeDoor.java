package com.bandup.infrastructure.realtime;

import java.util.UUID;

/** Decides at every handshake who may open a socket. Only study rooms use it. */
public interface RealtimeDoor {
    boolean open(UUID userId);
}
