package com.bandup.modules.practice.listening.entity;

import com.bandup.modules.practice.listening.enumType.DictationWordStatus;
import com.bandup.modules.practice.listening.enumType.Difficulty;

import java.util.List;

/** Exactly one of the two is there, depending on the kind of practice. */
public record PracticeResult(Written written, SpeechAssessment spoken) {
    public record Written(
            Difficulty difficulty, List<String> typed, List<DictationWordStatus> words) {}
}
