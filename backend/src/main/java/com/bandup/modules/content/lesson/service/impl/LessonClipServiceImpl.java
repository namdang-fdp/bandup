package com.bandup.modules.content.lesson.service.impl;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.api.dto.ClipMedia;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.lesson.entity.Lesson;
import com.bandup.modules.content.lesson.enumType.LessonStatus;
import com.bandup.modules.content.lesson.mapper.LessonMapper;
import com.bandup.modules.content.lesson.repository.LessonRepository;
import com.bandup.modules.content.lesson.service.LessonClipService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LessonClipServiceImpl implements LessonClipService {
    private static final Duration READ_TTL = Duration.ofHours(1);

    LessonRepository lessons;
    ObjectStorage storage;
    LessonMapper mapper;

    @Override
    public List<ListeningSource> publishedSources() {
        return lessons.findPublishedSources();
    }

    @Override
    public Optional<ListeningClip> publishedClip(UUID lessonId) {
        return published(lessonId).map(mapper::toClip);
    }

    @Override
    public Optional<ClipMedia> publishedMedia(UUID lessonId) {
        return published(lessonId)
                .map(lesson ->
                        new ClipMedia(
                                List.of(sign(lesson.getMediaObjectKey())),
                                lesson.getPosterObjectKey() == null
                                        ? null
                                        : sign(lesson.getPosterObjectKey())));
    }

    @Override
    public Optional<String> publishedMediaKey(UUID lessonId) {
        return published(lessonId).map(Lesson::getMediaObjectKey);
    }

    @Override
    public Map<UUID, String> posters(Collection<UUID> lessonIds) {
        return lessons
                .findByIdInAndStatusAndPosterObjectKeyNotNull(lessonIds, LessonStatus.PUBLISHED)
                .stream()
                .collect(
                        Collectors.toMap(
                                Lesson::getId, lesson -> sign(lesson.getPosterObjectKey())));
    }

    private Optional<Lesson> published(UUID lessonId) {
        return lessons.findByIdAndStatus(lessonId, LessonStatus.PUBLISHED);
    }

    private String sign(String objectKey) {
        return storage.presignRead(objectKey, READ_TTL);
    }
}
