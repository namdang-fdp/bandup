package com.bandup.modules.practice.scoring.entity;

import com.bandup.modules.practice.scoring.enumType.WritingCriterion;

import java.math.BigDecimal;

public record GradingCriterion(WritingCriterion code, BigDecimal score, String comment) {}
