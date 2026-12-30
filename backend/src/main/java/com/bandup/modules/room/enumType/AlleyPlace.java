package com.bandup.modules.room.enumType;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

/**
 * Where somebody is, and how far its ground reaches in metres. The maps are in
 * frontend/src/features/town/maps; crowd.test.ts there checks these numbers.
 */
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public enum AlleyPlace {
    ALLEY(-19, 6, -54, 4.4),
    CAFE(-17.8, 0.2, -31.25, -17.25);

    double x0;
    double x1;
    double z0;
    double z1;

    /** False for numbers that are none, too. */
    public boolean holds(double x, double z) {
        return x >= x0 && x <= x1 && z >= z0 && z <= z1;
    }
}
