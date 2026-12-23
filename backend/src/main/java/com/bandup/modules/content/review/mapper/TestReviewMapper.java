package com.bandup.modules.content.review.mapper;

import com.bandup.modules.content.review.dto.response.TestReviewResponse;
import com.bandup.modules.content.review.entity.TestReview;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface TestReviewMapper {
    TestReviewResponse toResponse(TestReview review, String actorName);
}
