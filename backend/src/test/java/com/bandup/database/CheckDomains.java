package com.bandup.database;

import java.util.List;

/**
 * Closed value sets, transcribed by hand from the comments in docs/architecture/db/*.sql (the design),
 * not from the migrations, so a missing or wrong CHECK in V1 fails a test.
 * Format: schema.table.column=VALUE|VALUE.
 * Left out on purpose: columns the exam adapter validates (part_code, question_type, difficulty, target_level,
 * rubric_code, feature_code), rows-as-data codes (role.code, permission.code, plan.code), and columns whose
 * design comment lists no values (source_type outside content.test, provider, study_interval.status, level on
 * sentence_frame).
 */
final class CheckDomains {

    static final List<String> ALL = List.of(
            "identity.app_user.status=ACTIVE|SUSPENDED|DELETED",
            "identity.learner_profile.target_exam=VSTEP|IELTS",
            "identity.learner_profile.ui_locale=vi|en",
            "identity.learner_profile.explanation_locale=vi|en",
            "billing.plan.period=MONTH|YEAR|LIFETIME",
            "billing.subscription.status=ACTIVE|EXPIRED|CANCELLED",
            "billing.subscription.source=MANUAL_GRANT|PAYMENT",
            "billing.payment_order.provider=PAYOS",
            "billing.payment_order.status=PENDING|PAID|CANCELLED|EXPIRED|FAILED",
            "content.test.exam_code=IELTS|VSTEP",
            "content.test.kind=FULL|SKILL|PART",
            "content.test.status=DRAFT|IN_REVIEW|PUBLISHED|ARCHIVED",
            "content.test.source_type=OFFICIAL_SAMPLE|BOOK|COMMUNITY|AI_GENERATED|CRAWLED",
            "content.section.skill=LISTENING|READING|WRITING|SPEAKING",
            "content.media_asset.kind=AUDIO|IMAGE",
            "content.test_review.action=SUBMIT|APPROVE|REQUEST_CHANGES|PUBLISH|ARCHIVE",
            "content.question_flag.reason=LOW_CORRECT_RATE|HIGH_CORRECT_RATE|DISTRACTOR_TRAP|USER_REPORT",
            "content.question_flag.status=OPEN|RESOLVED|DISMISSED",
            "content.import_job.status=UPLOADED|EXTRACTING|NEEDS_REVIEW|COMPLETED|FAILED",
            "content.generation_job.status=QUEUED|RUNNING|NEEDS_REVIEW|COMPLETED|FAILED",
            "content.topic.skill=WRITING|SPEAKING",
            "content.topic.status=DRAFT|IN_REVIEW|PUBLISHED|ARCHIVED",
            "content.topic_prompt.level=B1|B2|C1",
            "content.topic_expression.level=B1|B2|C1",
            "practice.attempt.mode=PRACTICE|MOCK_EXAM",
            "practice.attempt.status=IN_PROGRESS|SUBMITTED|GRADING|GRADED|ABANDONED",
            "practice.attempt_section.status=NOT_STARTED|IN_PROGRESS|SUBMITTED",
            "practice.score_result.scoring_policy=IELTS_V1|VSTEP_V1",
            "practice.score_result.scale=IELTS_BAND_9|VSTEP_10",
            "practice.score_result.level=B1|B2|C1",
            "practice.ai_grading.kind=WRITING|SPEAKING",
            "practice.ai_grading.status=QUEUED|RUNNING|SUCCEEDED|FAILED",
            "practice.speaking_session.mode=PRACTICE|EXAM",
            "practice.speaking_session.status=CREATED|LIVE|ENDED|FAILED",
            "vocabulary.deck.visibility=PRIVATE|PUBLIC",
            "vocabulary.vocab_item.source=MANUAL|FILE_IMPORT|PHRASE_SAVED|AI",
            "vocabulary.review_state.direction=EN_VI|VI_EN",
            "vocabulary.review_state.state=NEW|LEARNING|REVIEW|RELEARNING",
            "vocabulary.review_log.rating=AGAIN|HARD|GOOD|EASY",
            "vocabulary.vocab_import.status=UPLOADED|MAPPING|IMPORTING|COMPLETED|FAILED",
            "vocabulary.idea_exercise.status=SUBMITTED|FEEDBACK_READY|FAILED",
            "analytics.attempt_event.event_type=QUESTION_VIEW|OPTION_SELECT|OPTION_CHANGE|QUESTION_REVISIT|AUDIO_PLAY"
                    + "|WRITING_PAUSE|WRITING_REWRITE|SPEAKING_PAUSE|SPEAKING_FILLER|SPEAKING_SELF_CORRECT",
            "analytics.question_signal.inferred_confidence=SURE|UNSURE",
            "analytics.question_signal.confirmed_confidence=SURE|UNSURE",
            "engagement.goal_setting.reminder_channel=EMAIL|PUSH",
            "engagement.reminder.kind=REVIEW_DUE|STREAK_RISK|GOAL_UNMET",
            "engagement.reminder.channel=EMAIL|PUSH",
            "engagement.reminder.status=SCHEDULED|SENT|SKIPPED|FAILED",
            "engagement.push_device.platform=ANDROID|WEB",
            "room.room.privacy=PUBLIC|PRIVATE",
            "room.room.status=OPEN|CLOSED",
            "room.room_member.role=HOST|GUEST",
            "room.study_session.mode=POMODORO|FREE",
            "room.study_session.status=RUNNING|PAUSED|ENDED",
            "room.study_interval.type=FOCUS|SHORT_BREAK|LONG_BREAK",
            "community.post.status=DRAFT|PUBLISHED|ARCHIVED",
            "community.post_reaction.type=LIKE|LOVE|INSIGHTFUL",
            // Same domains as the columns above, applied to the other tables that repeat them.
            "content.generation_job.exam_code=IELTS|VSTEP",
            "content.topic.exam_code=IELTS|VSTEP",
            "practice.attempt.exam_code=IELTS|VSTEP",
            "practice.speaking_session.exam_code=IELTS|VSTEP",
            "analytics.skill_progress.exam_code=IELTS|VSTEP",
            "analytics.skill_progress.mode=PRACTICE|MOCK_EXAM",
            "practice.attempt_section.skill=LISTENING|READING|WRITING|SPEAKING",
            "practice.score_result.skill=LISTENING|READING|WRITING|SPEAKING",
            "analytics.question_signal.skill=LISTENING|READING|WRITING|SPEAKING",
            "analytics.user_baseline.skill=LISTENING|READING|WRITING|SPEAKING",
            "analytics.skill_progress.skill=LISTENING|READING|WRITING|SPEAKING",
            "community.friendship.status=PENDING|ACCEPTED|DECLINED|BLOCKED");

    private CheckDomains() {}
}
