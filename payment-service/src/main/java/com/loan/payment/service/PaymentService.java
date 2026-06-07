package com.loan.payment.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.loan.payment.client.LoanClient;
import com.loan.payment.client.NotificationClient;
import com.loan.payment.client.UserClient;
import com.loan.payment.dto.*;
import com.loan.payment.model.Idempotency;
import com.loan.payment.model.Payment;
import com.loan.payment.model.PaymentStatus;
import com.loan.payment.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final IdempotencyService idempotencyService;
    private final LoanClient loanClient;
    private final UserClient userClient;
    private final NotificationClient notificationClient;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    public PaymentResponse processPayment(String idempotencyKey, PaymentRequest request) {
        if (idempotencyKey == null || idempotencyKey.trim().isEmpty()) {
            throw new IllegalArgumentException("Idempotency-Key header is required for payment processing");
        }

        // 1. Check if key is already processed or processing
        Optional<Idempotency> existing = idempotencyService.findKey(idempotencyKey);
        if (existing.isPresent()) {
            Idempotency record = existing.get();
            if (record.getResponseStatus() == 202) {
                throw new IllegalArgumentException("A transaction with the same key is currently processing. Please wait.");
            }
            try {
                return objectMapper.readValue(record.getResponseBody(), PaymentResponse.class);
            } catch (Exception ex) {
                throw new RuntimeException("Error parsing cached payment response");
            }
        }

        // 2. Reserve key (commits immediately)
        try {
            idempotencyService.reserveKey(idempotencyKey);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Duplicate request in progress or already processed.");
        }

        try {
            // Run core business logic
            PaymentResponse response = executeCorePayment(request);

            // Commit key (commits immediately)
            String jsonBody = objectMapper.writeValueAsString(response);
            idempotencyService.commitKey(idempotencyKey, jsonBody, 200);

            return response;

        } catch (Exception ex) {
            // Release key so client can try again (commits immediately)
            idempotencyService.releaseKey(idempotencyKey);
            throw new IllegalArgumentException(ex.getMessage());
        }
    }

    @Transactional
    public PaymentResponse executeCorePayment(PaymentRequest request) {
        // Fetch Loan Details via Feign
        LoanDto loan = loanClient.getLoanDetails(request.getLoanId());
        if ("FROZEN".equalsIgnoreCase(loan.getStatus())) {
            throw new IllegalArgumentException("Cannot process payment. Loan account is frozen.");
        }
        if (!"APPROVED".equalsIgnoreCase(loan.getStatus())) {
            throw new IllegalArgumentException("Cannot process payment. Loan application status must be APPROVED.");
        }

        // Process Repayment in Loan Service
        RepaymentResponse repaymentResponse = loanClient.processRepayment(
                request.getLoanId(), new RepaymentRequest(request.getAmount()));

        if (!repaymentResponse.isSuccess()) {
            throw new IllegalArgumentException("Repayment processing failed: " + repaymentResponse.getMessage());
        }

        // Create transaction ID and payment record
        String txId = "TX-" + UUID.randomUUID().toString().toUpperCase().replaceAll("-", "").substring(0, 12);
        Payment payment = Payment.builder()
                .loanId(request.getLoanId())
                .amount(request.getAmount())
                .paymentStatus(PaymentStatus.SUCCESS)
                .transactionId(txId)
                .build();
        Payment savedPayment = paymentRepository.save(payment);

        // Audit Logging
        auditLogService.log("Payment", "PAYMENT_PROCESSED", savedPayment.getId(), null,
                String.format("Loan: %d, Amount: %s, TxId: %s", savedPayment.getLoanId(), savedPayment.getAmount(), txId));

        // Notify user via notification-service
        try {
            UserDto user = userClient.getUserById(loan.getUserId());
            NotificationRequest notification = NotificationRequest.builder()
                    .recipient(user.getEmail())
                    .event("PAYMENT_SUCCESS")
                    .message(String.format("Congratulations %s, your EMI payment of %s has been received successfully! Transaction ID: %s. Remaining balance: %s.",
                            user.getName(), savedPayment.getAmount(), txId, repaymentResponse.getRemainingDue()))
                    .build();
            notificationClient.sendNotification(notification);
        } catch (Exception ex) {
            // log notify failure
        }

        return PaymentResponse.builder()
                .paymentId(savedPayment.getId())
                .loanId(savedPayment.getLoanId())
                .amount(savedPayment.getAmount())
                .paymentStatus(savedPayment.getPaymentStatus().name())
                .transactionId(savedPayment.getTransactionId())
                .paymentDate(savedPayment.getPaymentDate())
                .build();
    }

    public List<Payment> getRepaymentHistory(Long loanId) {
        return paymentRepository.findByLoanId(loanId);
    }
}
