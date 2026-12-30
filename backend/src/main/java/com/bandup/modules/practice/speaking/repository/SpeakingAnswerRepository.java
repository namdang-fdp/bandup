package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingAnswerRepository extends JpaRepository<SpeakingAnswer, UUID> {
    List<SpeakingAnswer> findBySessionIdOrderByTurn(UUID sessionId);

    Optional<SpeakingAnswer> findBySessionIdAndTurn(UUID sessionId, int turn);

    /**
     * @return 0 when the answer is gone
     */
    @Transactional
    @Modifying
    @Query("UPDATE SpeakingAnswer a SET a.betterVoiceKey = :key WHERE a.id = :id")
    int keepBetterVoice(UUID id, String key);

    List<SpeakingAnswer> findByRecordingExpiresAtBefore(Instant now, Limit limit);
}
