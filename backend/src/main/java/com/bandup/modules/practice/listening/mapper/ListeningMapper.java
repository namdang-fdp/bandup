package com.bandup.modules.practice.listening.mapper;

import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.practice.listening.dto.response.ClipResponse;
import com.bandup.modules.practice.listening.dto.response.ClipSentenceResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceProgressResponse;
import com.bandup.modules.practice.listening.dto.response.SentenceShadowingResponse;
import com.bandup.modules.practice.listening.dto.response.SoundToFixResponse;
import com.bandup.modules.practice.listening.entity.Clip;
import com.bandup.modules.practice.listening.entity.ClipPreparation;
import com.bandup.modules.practice.listening.entity.ClipSentence;
import com.bandup.modules.practice.listening.entity.SentencePractice;
import com.bandup.modules.practice.listening.entity.SpeechAssessment;
import com.bandup.modules.practice.listening.enumType.ClipTiming;

import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

import java.time.Instant;

@Mapper(componentModel = "spring")
public interface ListeningMapper {
    /** What content knows. The rest of the clip belongs to practice. */
    @BeanMapping(ignoreUnmappedSourceProperties = {"id", "transcript"})
    @Mapping(target = "sourceId", ignore = true)
    @Mapping(target = "sourceVersion", ignore = true)
    @Mapping(target = "transcriptHash", ignore = true)
    @Mapping(target = "durationMs", ignore = true)
    @Mapping(target = "timing", ignore = true)
    @Mapping(target = "preparationId", ignore = true)
    @Mapping(target = "translationTries", ignore = true)
    @Mapping(target = "open", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    void copy(ListeningClip source, @MappingTarget Clip clip);

    /** Never the place, the text or the translation of the sentence. */
    @Mapping(target = "clipId", ignore = true)
    @Mapping(target = "sentenceIndex", ignore = true)
    @Mapping(target = "text", ignore = true)
    @Mapping(target = "wordCount", ignore = true)
    @Mapping(target = "translation", ignore = true)
    void copy(ClipPreparation.Sentence source, @MappingTarget ClipSentence sentence);

    @Mapping(target = "timed", source = "clip.timing")
    ClipResponse toResponse(
            Clip clip,
            String posterUrl,
            int sentenceCount,
            int dictationDone,
            int shadowingDone,
            Instant lastPractisedAt);

    default boolean timed(ClipTiming timing) {
        return timing == ClipTiming.READY;
    }

    @Mapping(target = "index", source = "sentence.sentenceIndex")
    @Mapping(target = "text", source = "shownText")
    @Mapping(target = "dictation", source = "dictation")
    @Mapping(target = "shadowing", source = "shadowing")
    ClipSentenceResponse toResponse(
            ClipSentence sentence,
            String shownText,
            SentencePractice dictation,
            SentencePractice shadowing);

    @Mapping(target = "practisedAt", source = "updatedAt")
    SentenceProgressResponse toResponse(SentencePractice practice);

    SentenceShadowingResponse toResponse(
            SpeechAssessment assessment, Integer bestScore, SoundToFixResponse soundToFix);
}
