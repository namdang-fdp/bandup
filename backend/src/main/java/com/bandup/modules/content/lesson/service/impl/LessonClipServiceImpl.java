package com.bandup.modules.content.lesson.service.impl;

import com.bandup.modules.content.api.dto.ClipMedia;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.lesson.service.LessonClipService;

import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** No lessons yet: BAND-87 fills this in. */
@Service
public class LessonClipServiceImpl implements LessonClipService {
    @Override
    public List<ListeningSource> publishedSources() {
        return List.of();
    }

    @Override
    public Optional<ListeningClip> publishedClip(UUID lessonId) {
        return Optional.empty();
    }

    @Override
    public Optional<ClipMedia> publishedMedia(UUID lessonId) {
        return Optional.empty();
    }

    @Override
    public Optional<String> publishedMediaKey(UUID lessonId) {
        return Optional.empty();
    }

    @Override
    public Map<UUID, String> posters(Collection<UUID> lessonIds) {
        return Map.of();
    }
}
