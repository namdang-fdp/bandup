package com.bandup.modules.intake.api.dto;

import java.math.BigDecimal;

/**
 * USD.
 *
 * @param expected when everything goes as usual
 * @param most when every answer is as long as it may be
 * @param left what may still be spent today; the work stops there
 */
public record IntakeCost(BigDecimal expected, BigDecimal most, BigDecimal left) {}
