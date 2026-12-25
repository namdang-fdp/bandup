package com.bandup.modules.practice.listening.entity;

import com.bandup.modules.practice.listening.enumType.PracticeKind;

import java.time.Instant;
import java.util.UUID;

/** How far one learner is with one kind of practice of a clip. */
public record PracticeTotal(UUID clipId, PracticeKind kind, long done, Instant lastAt) {}
