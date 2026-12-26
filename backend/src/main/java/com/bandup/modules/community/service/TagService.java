package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.response.TagResponse;

import java.util.UUID;

public interface TagService {
    TagResponse create(String name);

    /** The address stays, so links keep working. */
    TagResponse rename(UUID tagId, String name);

    /** Articles lose it. */
    void delete(UUID tagId);
}
