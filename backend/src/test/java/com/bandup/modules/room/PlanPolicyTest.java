package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.entity.StudyPlan;
import com.bandup.modules.room.enumType.PlanRepeat;
import com.bandup.modules.room.policy.PlanPolicy;

import org.junit.jupiter.api.Test;

import java.time.Instant;

class PlanPolicyTest {
    private static StudyPlan plan(PlanRepeat repeats, String zone, String first) {
        var plan = new StudyPlan();
        plan.setRepeats(repeats);
        plan.setZone(zone);
        plan.setFirstAt(Instant.parse(first));
        plan.setMinutes(90);
        return plan;
    }

    private static Instant next(StudyPlan plan, String now) {
        return PlanPolicy.next(plan, Instant.parse(now));
    }

    private static Instant latest(StudyPlan plan, String now) {
        return PlanPolicy.latest(plan, Instant.parse(now));
    }

    @Test
    void oneThatDoesNotRepeatStaysWhereItIs() {
        var once = plan(PlanRepeat.NONE, "Asia/Ho_Chi_Minh", "2027-01-04T13:00:00Z");
        assertThat(next(once, "2027-01-01T00:00:00Z")).isEqualTo("2027-01-04T13:00:00Z");
        assertThat(next(once, "2027-02-01T00:00:00Z")).isEqualTo("2027-01-04T13:00:00Z");
        assertThat(latest(once, "2027-01-04T11:59:00Z")).isNull();
        assertThat(latest(once, "2027-01-04T12:00:00Z")).isEqualTo("2027-01-04T13:00:00Z");
        assertThat(latest(once, "2027-02-01T00:00:00Z")).isEqualTo("2027-01-04T13:00:00Z");
    }

    @Test
    void theNextOneComesOnceTheLastIsOver() {
        var daily = plan(PlanRepeat.DAILY, "Asia/Ho_Chi_Minh", "2027-01-04T13:00:00Z");
        assertThat(next(daily, "2026-12-01T00:00:00Z")).isEqualTo("2027-01-04T13:00:00Z");
        assertThat(next(daily, "2027-01-04T14:29:59Z")).isEqualTo("2027-01-04T13:00:00Z");
        assertThat(next(daily, "2027-01-04T14:30:00Z")).isEqualTo("2027-01-05T13:00:00Z");
        var weekly = plan(PlanRepeat.WEEKLY, "Asia/Ho_Chi_Minh", "2027-01-04T13:00:00Z");
        assertThat(next(weekly, "2028-01-04T14:30:00Z")).isEqualTo("2028-01-10T13:00:00Z");
    }

    @Test
    void onePastMidnightIsStillRunning() {
        // 23:30 in Vietnam, until 01:00.
        var late = plan(PlanRepeat.DAILY, "Asia/Ho_Chi_Minh", "2027-01-04T16:30:00Z");
        assertThat(next(late, "2027-01-06T17:30:00Z")).isEqualTo("2027-01-06T16:30:00Z");
        assertThat(next(late, "2027-01-06T18:00:00Z")).isEqualTo("2027-01-07T16:30:00Z");
    }

    @Test
    void theHourStaysWhenTheClocksChange() {
        // 19:00 in Berlin, which leaves winter time on 2027-03-28.
        var weekly = plan(PlanRepeat.WEEKLY, "Europe/Berlin", "2027-03-22T18:00:00Z");
        assertThat(next(weekly, "2027-03-23T00:00:00Z")).isEqualTo("2027-03-29T17:00:00Z");
        assertThat(latest(weekly, "2027-04-01T00:00:00Z")).isEqualTo("2027-03-29T17:00:00Z");
    }

    @Test
    void aBoardStaysOpenUntilTheNextOneIsNear() {
        var daily = plan(PlanRepeat.DAILY, "Asia/Ho_Chi_Minh", "2027-01-04T13:00:00Z");
        assertThat(latest(daily, "2027-01-06T11:59:59Z")).isEqualTo("2027-01-05T13:00:00Z");
        assertThat(latest(daily, "2027-01-06T12:00:00Z")).isEqualTo("2027-01-06T13:00:00Z");
    }

    @Test
    void aReminderIsDueOnlyBeforeTheStart() {
        var daily = plan(PlanRepeat.DAILY, "Asia/Ho_Chi_Minh", "2027-01-04T13:00:00Z");
        daily.arrange(Instant.parse("2027-01-04T12:49:00Z"));
        assertThat(daily.getRemindAt()).isEqualTo("2027-01-04T12:50:00Z");
        daily.arrange(Instant.parse("2027-01-04T12:50:00Z"));
        assertThat(daily.getRemindAt()).isNull();
        assertThat(daily.getEndsAt()).isEqualTo("2027-01-04T14:30:00Z");
        daily.arrange(daily.getEndsAt());
        assertThat(daily.getRemindAt()).isEqualTo("2027-01-05T12:50:00Z");
    }
}
