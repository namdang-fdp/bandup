package com.bandup.modules.practice.speaking.repository;

import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SpeakingAnswerRepository extends JpaRepository<SpeakingAnswer, UUID> {
    List<SpeakingAnswer> findBySessionIdOrderByTurn(UUID sessionId);

    Optional<SpeakingAnswer> findBySessionIdAndTurn(UUID sessionId, int turn);

    List<SpeakingAnswer> findByRecordingExpiresAtBefore(Instant now, Limit limit);
}
