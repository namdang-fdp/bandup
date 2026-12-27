package com.bandup.modules.practice.scoring.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.WritingTask;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.AnswerContent;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.exception.GradingError;
import com.bandup.modules.practice.scoring.policy.VstepScoringPolicy;
import com.bandup.modules.practice.scoring.repository.AiGradingRepository;

import org.junit.jupiter.api.Test;
import org.springframework.beans.BeanUtils;

import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** What the running application cannot show without a second context. */
class GradingOffTest {
    private final AiGradingRepository gradings = mock();
    private final ContentApi content = mock();
    private final BillingApi billing = mock();

    /** A mock says that it takes nothing. */
    private final AiGate gate = mock();

    private final ControlApi control = mock();

    private final GradingServiceImpl service =
            new GradingServiceImpl(
                    control,
                    gate,
                    gradings,
                    null,
                    List.of(BeanUtils.instantiateClass(VstepScoringPolicy.class)),
                    content,
                    null,
                    billing,
                    null,
                    null,
                    null,
                    null);

    private GradingError refusal(WritingTask task) {
        var answer = new Answer(UUID.randomUUID());
        answer.setResponse(new AnswerContent(List.of(), "Dear Lan"));
        var part = new AttemptSection();
        part.setSkill(Skill.WRITING);
        part.addAnswer(answer);
        var attempt = new Attempt();
        attempt.setExamCode(ExamCode.VSTEP);
        attempt.addSection(part);
        when(gradings.findByAnswerIdAndStatusNot(any(), any())).thenReturn(Optional.empty());
        when(content.writingTask(any(), any())).thenReturn(task);
        var error = new GradingError[1];
        assertThatThrownBy(() -> service.request(attempt, answer.getQuestionId()))
                .isInstanceOfSatisfying(
                        ApiException.class, e -> error[0] = (GradingError) e.code());
        verifyNoInteractions(billing);
        assertThat(service.refusals(attempt).get(answer.getQuestionId()).name())
                .isEqualTo(error[0].name());
        return error[0];
    }

    @Test
    void takesNoUseWhenAiIsOffOrCannotSeeWhatTheTaskIsAbout() {
        var pictures = Collections.nCopies(4, "http://minio/picture");
        assertThat(refusal(new WritingTask("WRITING_ESSAY", "Topic", List.of())))
                .isEqualTo(GradingError.GRADING_UNAVAILABLE);
        assertThat(refusal(new WritingTask("WRITING_TASK1_ACADEMIC", "Topic", pictures)))
                .isEqualTo(GradingError.GRADING_UNAVAILABLE);
        when(gate.accepting()).thenReturn(true);
        when(control.open(any(), any())).thenReturn(true);
        assertThat(refusal(new WritingTask("WRITING_TASK1_ACADEMIC", "Topic", List.of())))
                .isEqualTo(GradingError.GRADING_NOT_SUPPORTED);
        assertThat(refusal(new WritingTask("WRITING_TASK1_ACADEMIC", "Topic", pictures)))
                .isEqualTo(GradingError.GRADING_NOT_SUPPORTED);
    }
}
