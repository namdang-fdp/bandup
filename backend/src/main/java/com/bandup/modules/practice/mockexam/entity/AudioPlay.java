package com.bandup.modules.practice.mockexam.entity;

import java.time.Instant;
import java.util.UUID;

/** A recording that was started. It goes on from there, whatever happens to the browser. */
public record AudioPlay(UUID mediaId, Instant startedAt) {}
