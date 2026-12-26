package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.community.dto.response.TagResponse;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.policy.SearchTextPolicy;
import com.bandup.modules.community.repository.TagRepository;
import com.bandup.modules.community.service.BlogService;
import com.bandup.modules.community.service.TagService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TagServiceImpl implements TagService {
    TagRepository tags;
    BlogService blog;

    @Override
    public TagResponse create(String name) {
        return save(new Tag(name, SearchTextPolicy.slug(name, "the")));
    }

    @Override
    public TagResponse rename(UUID tagId, String name) {
        var tag =
                tags.findById(tagId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        tag.setName(name);
        return save(tag);
    }

    @Override
    public void delete(UUID tagId) {
        tags.findById(tagId).ifPresent(tags::delete);
    }

    // Not @Transactional: the failed write must be over before it is answered.
    private TagResponse save(Tag tag) {
        try {
            UUID id = tags.saveAndFlush(tag).getId();
            return blog.tags().stream().filter(t -> t.id().equals(id)).findFirst().orElseThrow();
        } catch (DataIntegrityViolationException e) {
            throw new ApiException(CommunityError.TAG_EXISTS, null);
        }
    }
}
