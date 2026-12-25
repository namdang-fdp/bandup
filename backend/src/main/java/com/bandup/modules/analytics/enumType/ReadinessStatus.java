package com.bandup.modules.analytics.enumType;

public enum ReadinessStatus {
    /** More whole tests have to reach the goal, one after another. */
    NEED_TESTS,
    /** The scores are there, the learner was not sure often enough. */
    NEED_SURE,
    /** The scores are there, but how sure the learner was is not known for all of them. */
    SURE_UNKNOWN,
    READY
}
