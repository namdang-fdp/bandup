package com.bandup.modules.practice.attempt.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.PlacementResponse;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.PlacementPaper;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.attempt.enumType.PlacementStatus;
import com.bandup.modules.practice.attempt.exception.AttemptError;
import com.bandup.modules.practice.attempt.repository.AttemptRepository;
import com.bandup.modules.practice.attempt.repository.PlacementPaperRepository;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.attempt.service.PlacementService;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.scoring.service.ScoringService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PlacementServiceImpl implements PlacementService {
    /** What can be marked without AI. */
    private static final List<Skill> SKILLS = List.of(Skill.LISTENING, Skill.READING);

    AttemptRepository attempts;
    PlacementPaperRepository papers;
    AttemptService taking;
    ScoringService scoring;
    ContentApi content;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public PlacementResponse get(UUID actorId) {
        return new PlacementResponse(
                SKILLS.stream().flatMap(skill -> part(actorId, skill).stream()).toList());
    }

    private Optional<PlacementResponse.Part> part(UUID actorId, Skill skill) {
        var mine =
                attempts.findByUserIdAndModeOrderByIdDesc(actorId, AttemptMode.PLACEMENT).stream()
                        .filter(attempt -> attempt.getSections().getFirst().getSkill() == skill)
                        .toList();
        // It goes on although the paper was changed meanwhile.
        var open =
                mine.stream()
                        .filter(attempt -> attempt.getStatus() == AttemptStatus.IN_PROGRESS)
                        .filter(attempt -> content.exists(attempt.getTestId()))
                        .findFirst();
        if (open.isPresent()) {
            var outline = content.outline(open.get().getTestId());
            return Optional.of(part(skill, outline, PlacementStatus.IN_PROGRESS, open.get()));
        }
        return papers.findById(skill)
                .filter(paper -> content.exists(paper.getTestId()))
                .map(paper -> content.outline(paper.getTestId()))
                .filter(TestOutline::open)
                .map(outline -> {
                    var done =
                            mine.stream()
                                    .filter(attempt ->
                                            attempt.getTestId().equals(outline.id())
                                                    && attempt.getSubmittedAt() != null)
                                    .findFirst();
                    if (done.isPresent())
                        return part(skill, outline, PlacementStatus.DONE, done.get());
                    boolean seen =
                            attempts.existsByUserIdAndTestIdAndSubmittedAtNotNull(
                                    actorId, outline.id());
                    return part(
                            skill,
                            outline,
                            seen ? PlacementStatus.SEEN : PlacementStatus.READY,
                            null);
                });
    }

    private PlacementResponse.Part part(
            Skill skill, TestOutline outline, PlacementStatus status, Attempt attempt) {
        return new PlacementResponse.Part(
                skill,
                outline.id(),
                status,
                attempt == null ? null : attempt.getId(),
                outline.sections().stream().mapToInt(s -> s.questionIds().size()).sum(),
                // Without any part it holds only what is said about the whole test.
                content.paper(outline.id(), Set.of()).durationSeconds(),
                status == PlacementStatus.DONE ? score(attempt.getId()) : null);
    }

    private BigDecimal score(UUID attemptId) {
        return scoring.skillScores(List.of(attemptId)).get(attemptId).getFirst().scaledScore();
    }

    // Not @Transactional: a failed insert must be over before the other attempt is read.
    @Override
    public AttemptResponse start(UUID actorId, String skillName) {
        var skill = skill(skillName);
        try {
            return transaction.execute(status -> open(actorId, skill));
        } catch (DataIntegrityViolationException e) {
            // Someone pressed twice: the unique index let one of them in, which is open now.
            return transaction.execute(status -> open(actorId, skill));
        }
    }

    private static Skill skill(String name) {
        return SKILLS.stream()
                .filter(skill -> skill.name().equals(name))
                .findFirst()
                .orElseThrow(() -> new ApiException(CommonError.INVALID_REQUEST, null));
    }

    private AttemptResponse open(UUID actorId, Skill skill) {
        var part =
                part(actorId, skill)
                        .orElseThrow(
                                () -> new ApiException(AttemptError.PLACEMENT_NOT_AVAILABLE, null));
        return switch (part.status()) {
            case IN_PROGRESS -> taking.get(actorId, part.attemptId());
            case DONE, SEEN -> throw new ApiException(AttemptError.PLACEMENT_TAKEN, null);
            case READY -> {
                var sections = content.outline(part.testId()).sections();
                yield taking.start(
                        actorId,
                        new StartAttemptRequest(
                                part.testId(),
                                sections.stream().map(TestOutline.Section::id).toList(),
                                null),
                        AttemptMode.PLACEMENT);
            }
        };
    }

    @Override
    @Transactional
    public void choose(UUID actorId, String skillName, UUID testId) {
        var skill = skill(skillName);
        if (testId == null) {
            papers.deleteById(skill);
            return;
        }
        var outline = content.outline(testId);
        if (!outline.open()) throw new ApiException(PracticeError.TEST_NOT_OPEN, null);
        // The bands of IELTS need forty questions, so a short paper has no score there.
        if (!outline.examCode().equals("VSTEP")
                || !outline.kind().equals("PART")
                || !outline.sections().getFirst().skill().equals(skill.name()))
            throw new ApiException(AttemptError.PLACEMENT_PAPER_UNFIT, null);
        var paper = papers.findById(skill).orElseGet(PlacementPaper::new);
        paper.setSkill(skill);
        paper.setTestId(testId);
        paper.setChosenBy(actorId);
        paper.setChosenAt(Instant.now());
        papers.save(paper);
    }

    @Override
    @Transactional
    public void withdraw(Collection<UUID> testIds) {
        papers.deleteByTestIdIn(testIds);
    }
}
