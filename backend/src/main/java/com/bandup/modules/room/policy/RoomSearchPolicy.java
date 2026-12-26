package com.bandup.modules.room.policy;

public final class RoomSearchPolicy {
    private RoomSearchPolicy() {}

    /** For LIKE with ! as the escape. What people type is text, never a wildcard. */
    public static String pattern(String text) {
        return "%" + text.strip().toLowerCase().replaceAll("[!%_]", "!$0") + "%";
    }
}
