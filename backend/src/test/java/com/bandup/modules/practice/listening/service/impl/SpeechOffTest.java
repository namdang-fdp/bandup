package com.bandup.modules.practice.listening.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.SpeechAccount;
import com.bandup.infrastructure.ai.SpeechGate;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.ClipMedia;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.listening.Recordings;
import com.bandup.modules.practice.listening.entity.Clip;
import com.bandup.modules.practice.listening.entity.ClipSentence;
import com.bandup.modules.practice.listening.mapper.ListeningMapper;
import com.bandup.modules.practice.listening.repository.ClipRepository;
import com.bandup.modules.practice.listening.repository.ClipSentenceRepository;
import com.bandup.modules.practice.listening.repository.SentencePracticeRepository;

import org.jobrunr.scheduling.JobScheduler;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mapstruct.factory.Mappers;

import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** What the running application cannot show without a second context. */
class SpeechOffTest {
    private final UUID id = UUID.randomUUID();
    private final ClipRepository clips = mock();
    private final ClipSentenceRepository sentences = mock();
    private final ContentApi content = mock();
    private final RateLimiter limiter = mock();
    private final JobScheduler jobs = mock();

    /** A mock says that it takes nothing. */
    private final AiGate gate = mock();

    private final SpeechGate speech = mock();
    private final ControlApi control = mock();

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void saysSoAndTakesNoTurn(boolean used) {
        // Either all AI has stopped, or only the hours and the money for speech are gone.
        when(gate.accepting()).thenReturn(used);
        when(control.open(any(), any())).thenReturn(true);
        when(speech.shadowing()).thenReturn(used ? List.of() : List.of(SpeechAccount.FREE));
        var sentence = new ClipSentence();
        sentence.setText("Hello.");
        when(clips.findByIdAndOpenTrue(id)).thenReturn(Optional.of(new Clip(id)));
        when(sentences.findByClipIdAndSentenceIndex(id, 0)).thenReturn(Optional.of(sentence));
        when(content.clipMedia(any(), any())).thenReturn(new ClipMedia(List.of(), null));
        var service =
                new ListeningServiceImpl(
                        control,
                        gate,
                        speech,
                        clips,
                        sentences,
                        mock(SentencePracticeRepository.class),
                        null,
                        content,
                        null,
                        limiter,
                        Mappers.getMapper(ListeningMapper.class),
                        null,
                        null);
        assertThatThrownBy(() ->
                        service.shadowing(id, id, 0, new ByteArrayInputStream(Recordings.wav(1))))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        e -> assertThat(e.code()).isEqualTo(PracticeError.SPEECH_OFF));
        verifyNoInteractions(limiter);
        assertThat(service.get(id, id).speechScoring()).isFalse();
    }

    @Test
    void preparesAndTranslatesNothing() {
        var service =
                new ClipServiceImpl(null, gate, clips, sentences, null, content, jobs, null, null);
        service.enqueueWaiting();
        service.enqueueUntranslated();
        verifyNoInteractions(clips, jobs);
    }
}
