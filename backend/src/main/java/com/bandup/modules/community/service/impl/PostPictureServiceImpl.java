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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostPictureServiceImpl implements PostPictureService {
    private static final String JPEG = "image/jpeg";
    private static final UploadPolicy UPLOAD =
            new UploadPolicy("post-image", Set.of(JPEG), 2 << 20);
    private static final RateLimit UPLOAD_LIMIT = new RateLimit("post-image-upload", 10, 30);
    private static final RateLimit BULK_UPLOAD_LIMIT =
            new RateLimit("post-image-upload-bulk", 60, 1_000);
    private static final Pattern UPLOAD_KEY =
            Pattern.compile("tmp/post-image(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}){2}");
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
        var stored = store(actorId, uploadKey);
        try {
            var image =
                    transaction.execute(status -> {
                        posts.findLockedById(postId);
                        requireRoom(actorId, postId);
                        return images.save(stored.of(postId));
                    });
            return forAuthor(image);
        } catch (RuntimeException e) {
            deleteFile(stored.objectKey());
            throw e;
        }
    }

    private Stored store(UUID actorId, String uploadKey) {
        var clean =
                JpegCleaner.clean(storage.readUpload(UPLOAD, actorId, uploadKey))
                        .orElseThrow(() -> new ApiException(CommunityError.PICTURE_REFUSED, null));
        var file = storage.store(UPLOAD, JPEG, clean.bytes());
        return new Stored(file.key(), clean.width(), clean.height(), file.size());
    }

    @Override
    public PostUploadResponse createUpload(UUID actorId, boolean bulk, String contentType) {
        limiter.check(bulk ? BULK_UPLOAD_LIMIT : UPLOAD_LIMIT, actorId);
        return mapper.toResponse(storage.presignUpload(UPLOAD, actorId, contentType));
    }

    @Override
    public boolean isUploadKey(String address) {
        return UPLOAD_KEY.matcher(address).matches();
    }

    @Override
    public boolean store(
            UUID actorId, Collection<String> uploadKeys, Predicate<Map<String, Stored>> save) {
        Map<String, Stored> stored = new LinkedHashMap<>();
        boolean saved = false;
        try {
            for (var key : uploadKeys) stored.put(key, store(actorId, key));
            saved = save.test(stored);
            return saved;
        } finally {
            if (!saved) stored.values().forEach(file -> deleteFile(file.objectKey()));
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
