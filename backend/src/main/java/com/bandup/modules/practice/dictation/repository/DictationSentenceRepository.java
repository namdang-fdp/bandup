package com.bandup.modules.practice.dictation.repository;

import com.bandup.modules.practice.dictation.entity.DictationSentence;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DictationSentenceRepository extends JpaRepository<DictationSentence, UUID> {
    List<DictationSentence> findByUserIdAndClipIdIn(UUID userId, Collection<UUID> clipIds);

    Optional<DictationSentence> findByUserIdAndClipIdAndSentenceIndex(
            UUID userId, UUID clipId, int sentenceIndex);
}
