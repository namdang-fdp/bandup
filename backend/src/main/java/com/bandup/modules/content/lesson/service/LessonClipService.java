package com.bandup.modules.content.lesson.service;

import com.bandup.modules.content.api.dto.ClipMedia;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Published lessons for ContentApi. The id of a lesson is also the id of its only clip. */
public interface LessonClipService {
    /** The version is the time of the last change. */
    List<ListeningSource> publishedSources();

    Optional<ListeningClip> publishedClip(UUID lessonId);

    Optional<ClipMedia> publishedMedia(UUID lessonId);

    /** The storage key, never a link. */
    Optional<String> publishedMediaKey(UUID lessonId);

    /** Signed for one hour. Unknown ids and lessons without a picture are absent. */
    Map<UUID, String> posters(Collection<UUID> lessonIds);
}
