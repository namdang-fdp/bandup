package com.bandup.modules.room.service;

/** Keeps what the signs and the board say about the speaking room up to date. */
public interface AlleyTurnService {
    /** Lets the alleys load their people again in which somebody moved on in the queue. */
    void tick();
}
