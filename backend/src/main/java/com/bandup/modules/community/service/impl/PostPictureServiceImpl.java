package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.JpegCleaner;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.community.dto.response.PostPictureResponse;
import com.bandup.modules.community.dto.response.PostUploadResponse;
import com.bandup.modules.community.entity.PostImage;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.mapper.PostMapper;
import com.bandup.modules.community.repository.PostImageRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.service.PostPictureService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostPictureServiceImpl implements PostPictureService {
    private static final String JPEG = "image/jpeg";
    private static final UploadPolicy UPLOAD =
            new UploadPolicy("post-image", Set.of(JPEG), 2 << 20);
    private static final RateLimit UPLOAD_LIMIT = new RateLimit("post-image-upload", 10, 30);
    private static final int MAX_PICTURES = 40;
    private static final Duration AUTHOR_TTL = Duration.ofHours(1);

    /** Short, because a link keeps working after the article is taken down. */
    private static final Duration PUBLIC_TTL = Duration.ofMinutes(15);

    private static final String PUBLIC_ADDRESS = "/api/v1/blog/images/";

    PostImageRepository images;
    PostRepository posts;
    PostPublicationRepository publications;
    ObjectStorage storage;
    RateLimiter limiter;
    PostMapper mapper;
    TransactionTemplate transaction;

    @Override
    public PostUploadResponse createUpload(UUID actorId, UUID postId) {
        requireRoom(actorId, postId);
        limiter.check(UPLOAD_LIMIT, actorId);
        return mapper.toResponse(storage.presignUpload(UPLOAD, actorId, JPEG));
    }

    @Override
    public PostPictureResponse add(UUID actorId, UUID postId, String uploadKey) {
        requireRoom(actorId, postId);
        // Outside a transaction: moving a file can take seconds.
        var clean =
                JpegCleaner.clean(storage.readUpload(UPLOAD, actorId, uploadKey))
                        .orElseThrow(() -> new ApiException(CommunityError.PICTURE_REFUSED, null));
        var stored = storage.store(UPLOAD, JPEG, clean.bytes());
        try {
            var image =
                    transaction.execute(status -> {
                        posts.findLockedById(postId);
                        requireRoom(actorId, postId);
                        return images.save(
                                new PostImage(
                                        postId,
                                        stored.key(),
                                        clean.width(),
                                        clean.height(),
                                        stored.size()));
                    });
            return forAuthor(image);
        } catch (RuntimeException e) {
            deleteFile(stored.key());
            throw e;
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<PostPictureResponse> list(UUID postId) {
        return images.findByPostIdOrderById(postId).stream().map(this::forAuthor).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PostPictureResponse> listPublic(Collection<UUID> imageIds) {
        return images.findAllById(imageIds).stream()
                .map(image -> mapper.toResponse(image, PUBLIC_ADDRESS + image.getId()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public String publicLink(UUID imageId) {
        return images.findById(imageId)
                .filter(image -> publications.shows(image.getPostId(), imageId))
                .map(image -> storage.presignRead(image.getObjectKey(), PUBLIC_TTL))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    @Transactional
    public void deleteAllBut(UUID postId, Set<UUID> used) {
        var unused =
                images.findByPostIdOrderById(postId).stream()
                        .filter(image -> !used.contains(image.getId()))
                        .toList();
        if (unused.isEmpty()) return;
        images.deleteAll(unused);
        var keys = unused.stream().map(PostImage::getObjectKey).toList();
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        keys.forEach(key -> deleteFile(key));
                    }
                });
    }

    private PostPictureResponse forAuthor(PostImage image) {
        return mapper.toResponse(image, storage.presignRead(image.getObjectKey(), AUTHOR_TTL));
    }

    private void requireRoom(UUID actorId, UUID postId) {
        var post =
                posts.findById(postId)
                        .filter(p -> p.getAuthorId().equals(actorId))
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (post.getStatus() == PostStatus.IN_REVIEW)
            throw new ApiException(CommunityError.POST_NOT_EDITABLE, null);
        if (images.countByPostId(postId) >= MAX_PICTURES)
            throw new ApiException(CommunityError.TOO_MANY_PICTURES, null);
    }

    private void deleteFile(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException e) {
            // The save already succeeded or failed on its own; an orphan only costs space.
            log.warn("Could not delete an unused picture: {}", e.getClass().getName());
        }
    }
}
