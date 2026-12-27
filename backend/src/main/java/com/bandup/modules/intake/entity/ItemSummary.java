package com.bandup.modules.intake.entity;

import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.enumType.ItemState;

import java.util.List;
import java.util.UUID;

/** An item without the JSON it came with, which can be large. */
public record ItemSummary(
        UUID id,
        UUID packageId,
        String ref,
        ItemState state,
        Integer checkedVersion,
        Integer solvedVersion,
        List<IntakeFinding> findings) {}
