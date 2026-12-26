package com.bandup.modules.room.entity;

import java.util.UUID;

/**
 * Where the provider holds something.
 *
 * @param id of the track or the view
 */
public record CallPlace(UUID id, String line, String mid) {}
