# Endpoint của backend-legacy

> Đã xoá `backend-legacy/` ngày 2026-12-31 (BAND-30). Mã cũ còn trong lịch sử Git: `git log -- backend-legacy/`.

BAND-10 · nguồn: `backend-legacy/` tại commit `10819c1` · 147 endpoint

Danh sách này **sinh một lần bằng script** từ annotation trong `backend-legacy/**/controllers/`, không cập nhật tay. Dùng để đối chiếu khi port từng module (xem [ADR-012](../adr/012-port.md)): cột cuối để trống cho bảng hành vi cần giữ, fixture và API mới của từng task port.

- Audit [backend](backend.md) đếm 152 vì tính cả các dòng `@...Mapping` đang bị comment (code chết, không phải endpoint chạy được). Danh sách này chỉ có 147 endpoint đang hoạt động.
- Mọi endpoint hiện mở công khai hoặc thiếu kiểm quyền (xem audit). Danh sách này **không** phải danh sách chức năng phải giữ.

## AnswerController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/answers/ielts/test/{attemptId}` | `submitIeltsAnswerForTest` | Lưu bằng `PUT /api/v1/attempts/{id}/answers` rồi `POST /api/v1/attempts/{id}/submit`. Giữ quy tắc so chữ và bảng Nghe, Đọc có bảng riêng (BAND-22) |
| DELETE | `/api/answers/{attemptSectionId}/{questionId}` | `deleteAnswer` | `PUT /api/v1/attempts/{id}/answers`, gửi rỗng là xoá (BAND-22) |
| GET | `/api/answers/attempts/{attemptId}/answers` | `getAttemptAnswers` | `GET /api/v1/attempts/{id}/result`, chỉ sau khi nộp (BAND-22) |
| POST | `/api/answers/writing/{attemptSectionId}/{questionId}/save` | `saveWritingAnswer` | `PUT /api/v1/attempts/{id}/answers` (BAND-22). Chấm ở BAND-24 |
| POST | `/api/answers/speaking/{attemptSectionId}/upload-url` | `generateSpeakingUploadUrl` | Loại (BAND-22). BAND-24 làm phiên nói trực tiếp |
| POST | `/api/answers/speaking/{attemptSectionId}/save` | `saveSpeakingAnswer` | Loại (BAND-22). BAND-24 làm phiên nói trực tiếp |

## AttemptController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/attempts/{testId}` | `createAttempt` | `POST /api/v1/attempts`, chọn phần ngay khi bắt đầu (BAND-22) |
| GET | `/api/attempts/by-user/{userId}` | `getAllAttemptsByUserId` | `GET /api/v1/attempts`, chỉ bài của mình (BAND-22) |
| GET | `/api/attempts/by-user/{userId}/by-test/{testId}` | `getAllAttemptsByUserIdAndTestId` | `GET /api/v1/attempts?testId=` (BAND-22) |
| GET | `/api/attempts/{id}` | `getAttemptById` | `GET /api/v1/attempts/{id}` (BAND-22) |
| GET | `/api/attempts/by-user/{userId}/by-status` | `getAttemptsByUserIdAndStatus` | `GET /api/v1/attempts?status=` (BAND-22) |
| PUT | `/api/attempts/{id}` | `updateAttempt` | Loại (BAND-22): client sửa được trạng thái và điểm |
| DELETE | `/api/attempts/{id}` | `deleteAttempt` | `POST /api/v1/attempts/{id}/abandon`, không xoá dữ liệu (BAND-22) |
| GET | `/api/attempts/{attemptId}/detail` | `getAttemptDetail` | `GET /api/v1/attempts/{id}/result` (BAND-22) |

## AttemptSectionController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/attempt-sections/{attemptId}/section/{sectionId}` | `createAttemptSection` | Gộp vào `POST /api/v1/attempts` (BAND-22) |
| GET | `/api/attempt-sections/by-attempt/{attemptId}` | `getAllAttemptSectionsByAttemptId` | Gộp vào `GET /api/v1/attempts/{id}` (BAND-22) |
| GET | `/api/attempt-sections/by-attempt/{attemptId}/by-status` | `getAttemptSectionsByAttemptIdAndStatus` | Gộp vào `GET /api/v1/attempts/{id}` (BAND-22) |
| PATCH | `/api/attempt-sections/{id}/status` | `updateAttemptSectionStatus` | Loại (BAND-22): server tự đổi trạng thái khi nộp |
| GET | `/api/attempt-sections/by-attempt/{attemptId}/by-section/{sectionId}` | `getAttemptSectionByAttemptIdAndSectionId` | Gộp vào `GET /api/v1/attempts/{id}` (BAND-22) |
| DELETE | `/api/attempt-sections/{id}` | `deleteAttemptSection` | Loại (BAND-22): bỏ cả bài bằng `abandon` |

## AuthenticationController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/auth/register` | `registerByEmail` | |
| POST | `/api/auth/login` | `loginByEmail` | |
| POST | `/api/auth/logout` | `logout` | |
| POST | `/api/auth/refresh` | `refreshAccessToken` | |
| POST | `/api/auth/verify` | `verifyOtp` | |
| POST | `/api/auth/account/forget` | `forgetPassword` | |
| POST | `/api/auth/account/verify` | `verifyForgetPassword` | |
| POST | `/api/auth/account/reset-password` | `resetPassword` | |

## BlogController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/blog/create` | `createBlogPost` | |
| GET | `/api/blog/{blogPostId}` | `getBlogPostDetails` | |
| POST | `/api/blog/{blogPostId}/read` | `addNumberOfReader` | |
| GET | `/api/blog/search` | `getBlogPosts` | |
| GET | `/api/blog/featured` | `getFeaturedBlogPosts` | |
| GET | `/api/blog/tags` | `getAllTags` | |
| POST | `/api/blog/{blogPostId}/react` | `reactToBlogPost` | |
| GET | `/api/blog/stats` | `getBlogStats` | |
| PUT | `/api/blog/{blogPostId}` | `updateBlogPost` | |
| DELETE | `/api/blog/{blogPostId}` | `deleteBlogPost` | |

## CardController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/quizlet/deck/{deckId}/card/create` | `createCard` | `POST /api/v1/decks/{id}/items`. Bản cũ không kiểm chủ bộ, bản mới có (BAND-25) |
| POST | `/api/quizlet/deck/{deckId}/card` | `getCards` | Gộp vào `GET /api/v1/decks/{id}` (BAND-25) |
| DELETE | `/api/quizlet/deck/card/{cardId}` | `deleteCard` | `DELETE /api/v1/decks/{id}/items/{itemId}` (BAND-25) |
| PUT | `/api/quizlet/deck/card/{cardId}/update` | `updateCard` | `PUT /api/v1/decks/{id}/items/{itemId}` (BAND-25) |

## CommentController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/comments/{testId}` | `createComment` | |
| GET | `/api/comments/by-test/{testId}` | `getCommentsByTestId` | |
| PUT | `/api/comments/{commentId}` | `updateComment` | |
| DELETE | `/api/comments/{commentId}` | `deleteComment` | |
| GET | `/api/comments/count/by-test/{testId}` | `countCommentsByTestId` | |
| POST | `/api/comments/blog/{blogId}` | `createBlogComment` | |

## CrawTestController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/admin/craw-tests/reading/import-all` | `importAllReadingTests` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |
| POST | `/api/admin/craw-tests/reading/import/{testNumber}` | `importSingleReadingTest` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |
| POST | `/api/admin/craw-tests/reading/import-batch` | `importBatchReadingTests` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |
| POST | `/api/admin/craw-tests/listening/import-all` | `importAllListeningTests` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |
| POST | `/api/admin/craw-tests/listening/import-batch` | `importBatchListeningTests` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |
| POST | `/api/admin/craw-tests/speaking/import-all` | `importAllSpeakingTests` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |
| POST | `/api/admin/craw-tests/writing/import-all` | `importAllWritingTests` | Loại: đọc ổ đĩa của server và xuất bản thẳng. Thay bằng `POST /api/v1/my/tests/import` (BAND-21) |

## DeckController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/quizlet/deck/create` | `createDeck` | `POST /api/v1/decks`. Bỏ công khai và mật khẩu (BAND-25) |
| POST | `/api/quizlet/deck/{deckId}` | `getDeck` | `GET /api/v1/decks/{id}`, chỉ bộ của mình (BAND-25) |
| GET | `/api/quizlet/deck` | `getDecks` | `GET /api/v1/decks`, chỉ bộ của mình, tìm theo tên (BAND-25) |
| DELETE | `/api/quizlet/deck/{deckId}/delete` | `deleteDeck` | `DELETE /api/v1/decks/{id}` (BAND-25) |
| PUT | `/api/quizlet/deck/{deckId}/update` | `updateDeck` | `PUT /api/v1/decks/{id}` cho tên và mô tả. Thẻ sửa bằng route riêng để giữ lịch sử ôn (BAND-25) |
| GET | `/api/quizlet/stats` | `getStats` | Loại (BAND-25): thống kê toàn hệ thống, không còn bảng |
| GET | `/api/quizlet/stats/completion-rate` | `getCompletionRate` | Loại (BAND-25): thống kê toàn hệ thống, không còn bảng |
| POST | `/api/quizlet/deck/{deckId}/add-learner` | `addLearner` | Thay bằng `POST /api/v1/decks/{id}/reviews`, lưu từng lần trả lời (BAND-25) |

## FlashCardController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/v1/flashcards/Document-upload-url` | `generateUploadUrl` | Hoãn sang E1 (BAND-25) |
| POST | `/api/v1/flashcards/FlashCard-generate` | `generateFlashCards` | Hoãn sang E1 (BAND-25) |

## MediaController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/media/presign` | `createPresignedUploadUrl` | `POST /api/v1/my/tests/uploads` (BAND-20, BAND-21) |
| POST | `/api/media` | `saveMediaRecord` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| POST | `/api/media/media/bulk-save` | `saveMultipleMedia` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| GET | `/api/media/signed-url` | `getSignedUrl` | Bỏ. Ai có key là đọc được file |

## PaymentController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/payment/url` | `createUrl` | |
| POST | `/api/payment/webhook` | `handleWebhook` | |

## ProfileController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| GET | `/api/profile/accounts` | `getAccounts` | |
| POST | `/api/profile/update` | `updateProfile` | |
| GET | `/api/profile/me` | `getMyProfile` | |
| GET | `/api/profile/{userId}/avt-info` | `getUserAvatarInfo` | |
| POST | `/api/profile/avatar/presign` | `createAvatarPresignedUrl` | |
| POST | `/api/profile/avatar/save` | `saveAvatar` | |
| GET | `/api/profile/avatar` | `getAvatar` | |
| DELETE | `/api/profile/avatar` | `deleteAvatar` | |

## QuestionController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/sections/{sectionId}/questions` | `createQuestion` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| POST | `/api/sections/{sectionId}/questions/bulk` | `createMultipleQuestions` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| GET | `/api/sections/{sectionId}/questions` | `getAllQuestionsBySectionId` | Nội dung qua bài làm, không có đáp án (BAND-22) |
| GET | `/api/questions/{id}` | `getQuestionById` | Nội dung qua bài làm, không có đáp án (BAND-22) |
| PUT | `/api/questions/{id}` | `updateQuestion` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| DELETE | `/api/questions/{id}` | `deleteQuestion` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |

## ReplyController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/replies/{commentId}` | `createReply` | |
| GET | `/api/replies/by-comment/{commentId}` | `getAllRepliesByCommentId` | |
| PUT | `/api/replies/{replyId}` | `updateReply` | |
| DELETE | `/api/replies/{replyId}` | `deleteReply` | |

## RoomController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/rooms` | `createRoom` | |
| GET | `/api/rooms/{roomId}` | `getRoomById` | |
| GET | `/api/rooms/code/{roomCode}` | `getRoomByCode` | |
| GET | `/api/rooms/public` | `getAllPublicRooms` | |
| POST | `/api/rooms/{roomId}/join` | `joinRoom` | |
| POST | `/api/rooms/{roomId}/leave` | `leaveRoom` | |
| DELETE | `/api/rooms/{roomId}/members/{targetUserId}` | `removeMember` | |
| POST | `/api/rooms/{roomId}/transfer-host/{newHostId}` | `transferHost` | |
| PUT | `/api/rooms/{roomId}` | `updateRoom` | |
| DELETE | `/api/rooms/{roomId}` | `deleteRoom` | |
| GET | `/api/rooms/check-user-in-room` | `checkUserInRoom` | |
| GET | `/api/rooms/stats` | `getStats` | |
| GET | `/api/rooms/analytics` | `getTopRoomsAnalytics` | |

## SectionController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/sections/test/{testId}` | `createSection` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| POST | `/api/sections/test/{testId}/bulk` | `createMultipleSections` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| GET | `/api/sections/{id}` | `getSectionById` | Nội dung qua bài làm, không có đáp án (BAND-22) |
| GET | `/api/sections/test/{testId}` | `getSectionsByTestId` | Nội dung qua bài làm, không có đáp án (BAND-22) |
| PUT | `/api/sections/{id}` | `updateSection` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| DELETE | `/api/sections/{id}` | `deleteSection` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| DELETE | `/api/sections/{testId}` | `deletedSectionByTestIdandStatus` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |

## SpeakingEvaluationController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/v1/evaluations/speaking/evaluate/{answerId}` | `evaluateSpeaking` | |
| GET | `/api/v1/evaluations/speaking/answer/{answerId}` | `getEvaluationByAnswerId` | |
| GET | `/api/v1/evaluations/speaking/attempts/{attemptId}/detail` | `getAttemptDetailWithEvaluations` | |

## StatsController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| GET | `/api/stats/day` | `getDailyStats` | |
| GET | `/api/stats/month` | `getMonthlyStats` | |
| GET | `/api/stats/year` | `getYearlyStats` | |
| GET | `/api/stats/session-overview` | `getOverviewStats` | |

## StudySessionController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/study-sessions/create` | `createStudySession` | |
| POST | `/api/study-sessions/{sessionId}/intervals/{intervalId}/start` | `startInterval` | |
| PATCH | `/api/study-sessions/{sessionId}/intervals/{intervalId}/ping` | `pingInterval` | |
| POST | `/api/study-sessions/{sessionId}/intervals/{intervalId}/pause` | `pauseInterval` | |
| POST | `/api/study-sessions/{sessionId}/intervals/{intervalId}/resume` | `resumeInterval` | |
| POST | `/api/study-sessions/{sessionId}/intervals/{intervalId}/end` | `endInterval` | |
| POST | `/api/study-sessions/{sessionId}/intervals/{intervalId}/reset` | `resetInterval` | |
| GET | `/api/study-sessions/status/{status}` | `getStudySessionsByStatus` | |
| GET | `/api/study-sessions/top-users` | `getTopUsersByStudyTime` | |

## TaskController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/tasks/create` | `createTask` | |
| GET | `/api/tasks` | `getAllTasks` | |
| GET | `/api/tasks/incomplete` | `getIncompleteTasks` | |
| GET | `/api/tasks/completed` | `getCompletedTasks` | |
| GET | `/api/tasks/today` | `getTodayTasks` | |
| GET | `/api/tasks/by-date` | `getTasksByDate` | |
| PUT | `/api/tasks/{taskId}` | `updateTask` | |
| PATCH | `/api/tasks/{taskId}/toggle` | `toggleTaskCompletion` | |
| DELETE | `/api/tasks/{taskId}` | `deleteTask` | |

## TestApiController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| GET | `/api/health` | `health` | |

## TestController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/tests` | `createTest` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| GET | `/api/tests` | `getAllTests` | `GET /api/v1/tests` (BAND-20) |
| GET | `/api/tests/sorted` | `getAllTestsSorted` | `GET /api/v1/tests` (BAND-20) |
| GET | `/api/tests/{id}` | `getTestById` | `GET /api/v1/tests/{testId}` (BAND-20) |
| POST | `/api/tests/{id}/increase-view` | `increaseViewCount` | Bỏ. Đếm từ bài làm thật |
| GET | `/api/tests/by-skill` | `getBySkillName` | `GET /api/v1/tests` (BAND-20) |
| GET | `/api/tests/search` | `searchByTitle` | `GET /api/v1/tests` (BAND-20) |
| PUT | `/api/tests/{id}` | `updateTest` | `/api/v1/my/tests`: lưu cả cây (BAND-20, BAND-21) |
| DELETE | `/api/tests/{id}` | `deleteTest` | Bản nháp: `DELETE /api/v1/my/tests/{id}`. Đề đã xuất bản: `POST /api/v1/admin/tests/{id}/archive` (BAND-21) |
| DELETE | `/api/tests/{userId}/by-status` | `deleteAllTestsByUserIdAndStatus` | Loại: xoá hàng loạt, kể cả đề đã xuất bản (BAND-21) |

## WritingEvaluationController

| Method | Đường dẫn | Hàm | Hành vi cần giữ / API mới |
|---|---|---|---|
| POST | `/api/v1/evaluations/writing/evaluate/{answerId}` | `evaluateWriting` | |
| GET | `/api/v1/evaluations/writing/attempts/{attemptId}/detail` | `getAttemptDetailWithEvaluations` | |
