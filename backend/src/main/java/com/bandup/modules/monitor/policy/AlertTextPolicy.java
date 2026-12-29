package com.bandup.modules.monitor.policy;

import com.bandup.modules.monitor.entity.Alert;

/** The words of an alert in Discord. The owner reads Vietnamese there. */
public final class AlertTextPolicy {
    private AlertTextPolicy() {}

    public static String text(Alert alert) {
        String what =
                switch (alert.getKind()) {
                    case AI_MONEY -> "Tiền AI đã tới mốc cảnh báo, " + alert.getSubject();
                    case CALL_GB -> "Cuộc gọi trong phòng học sắp hết phần miễn phí";
                    case SPEECH_HOURS -> "Azure Speech sắp hết giờ miễn phí";
                    case SPEECH_MONEY ->
                            "Tiền Azure Speech S0 đã chạm mức dừng, " + alert.getSubject();
                    case ERRORS -> "Web đang lỗi nhiều";
                    case SLOW_ROUTE -> "Chậm: " + alert.getSubject();
                    case JOBS -> "Có việc chạy nền bị hỏng hẳn";
                    case SIGN_INS -> "Nhiều lượt đăng nhập sai bất thường";
                    case SERVICE -> "Không trả lời 3 phút liền: " + alert.getSubject();
                    case PAYMENT -> "Đơn " + alert.getSubject() + " trả tiền không khớp";
                };
        String detail = alert.getDetail() == null ? "" : " (" + alert.getDetail() + ")";
        return what + detail;
    }

    /** Where the owner can look or act. */
    public static String page(Alert alert) {
        return switch (alert.getKind()) {
            case AI_MONEY, CALL_GB, SPEECH_HOURS, SPEECH_MONEY -> "/admin/money";
            case PAYMENT -> "/admin/orders";
            case JOBS, SERVICE -> "/admin/system";
            default -> "/admin/alerts";
        };
    }
}
