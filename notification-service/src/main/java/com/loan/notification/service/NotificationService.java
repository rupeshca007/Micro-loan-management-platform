package com.loan.notification.service;

import com.loan.notification.dto.NotificationRequest;
import com.loan.notification.model.Notification;
import com.loan.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;

    @Transactional
    public void sendNotification(NotificationRequest request) {
        Notification notification = Notification.builder()
                .recipient(request.getRecipient())
                .event(request.getEvent())
                .message(request.getMessage())
                .build();

        notificationRepository.save(notification);

        // Simulation dispatch logs
        log.info("=========================================");
        log.info("SIMULATING NOTIFICATION DISPATCH");
        log.info("Recipient: {}", request.getRecipient());
        log.info("Event Type: {}", request.getEvent());
        log.info("Message body: {}", request.getMessage());
        log.info("=========================================");
        
        System.out.println(">>> SIMULATED NOTIFICATION SENT TO " + request.getRecipient() + " [EVENT: " + request.getEvent() + "]: " + request.getMessage());
    }
}
