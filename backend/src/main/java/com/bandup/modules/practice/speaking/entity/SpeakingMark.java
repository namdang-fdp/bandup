package com.bandup.modules.practice.speaking.entity;

import com.bandup.modules.practice.speaking.enumType.SpeakingCriterion;

import java.math.BigDecimal;

public record SpeakingMark(SpeakingCriterion code, BigDecimal score, String comment) {}
