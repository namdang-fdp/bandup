package com.bandup.modules.identity.entity;

import com.bandup.modules.identity.enumType.OnboardingMark;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

import java.io.Serializable;
import java.util.UUID;

@Embeddable
public record LearnerMarkId(UUID userId, @Enumerated(EnumType.STRING) OnboardingMark mark)
        implements Serializable {}
