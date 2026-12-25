package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.ReviewDirection;

/**
 * What one direction asks of a learner today.
 *
 * @param due words seen before that are due
 * @param unseen words never answered
 * @param done words answered today that are not due again today
 * @param begun words answered today for the first time
 */
public record DailyLoad(ReviewDirection direction, long due, long unseen, long done, long begun) {}
