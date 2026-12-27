package com.bandup.modules.practice.speaking.service;

import com.bandup.modules.practice.speaking.dto.request.CreateExaminerRequest;
import com.bandup.modules.practice.speaking.dto.request.SaveExaminerRequest;
import com.bandup.modules.practice.speaking.dto.response.ExaminerListResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerResponse;
import com.bandup.modules.practice.speaking.dto.response.ExaminerUploadResponse;
import com.bandup.modules.practice.speaking.entity.Examiner;

import java.util.Optional;
import java.util.UUID;

/** Faces for the speaking room. A private one of somebody else does not exist: NOT_FOUND. */
public interface ExaminerService {
    ExaminerListResponse list(UUID actorId);

    /** A form to upload one GLB file with. */
    ExaminerUploadResponse upload(UUID actorId);

    /** Starts the conversion. The examiner is READY or FAILED a little later. */
    ExaminerResponse create(UUID actorId, CreateExaminerRequest request);

    ExaminerResponse save(UUID actorId, UUID examinerId, SaveExaminerRequest request);

    /** Lets everybody choose one of the actor's own examiners, or stops it. */
    ExaminerResponse share(UUID actorId, UUID examinerId, boolean shared);

    void delete(UUID actorId, UUID examinerId);

    /** One that this learner can enter a room with. EXAMINER_NOT_READY while it is converted. */
    Examiner usable(UUID userId, UUID examinerId);

    /** Empty when the learner cannot see it any more. */
    Optional<ExaminerResponse> describe(UUID userId, UUID examinerId);

    void enqueue(UUID examinerId);

    /** Has the file converted. Storage and Blender are slow, so no transaction is open. */
    void convert(UUID examinerId);

    void fail(UUID examinerId, String reason);

    /** Has a picture taken of every face that has none, a few times at most. */
    void enqueuePortraits();

    void portrait(UUID examinerId);
}
