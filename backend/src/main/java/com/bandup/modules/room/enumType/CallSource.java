package com.bandup.modules.room.enumType;

/** What somebody sends into a call. */
public enum CallSource {
    MIC,
    CAMERA,
    SCREEN;

    public boolean isVideo() {
        return this != MIC;
    }
}
