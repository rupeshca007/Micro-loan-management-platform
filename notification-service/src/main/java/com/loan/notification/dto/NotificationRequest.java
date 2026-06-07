package com.loan.notification.dto;

import lombok.Data;

@Data
public class NotificationRequest {
    private String recipient;
    private String event;
    private String message;
}
