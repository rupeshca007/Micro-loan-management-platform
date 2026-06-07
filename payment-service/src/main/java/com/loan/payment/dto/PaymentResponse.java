package com.loan.payment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentResponse {
    private Long paymentId;
    private Long loanId;
    private BigDecimal amount;
    private String paymentStatus;
    private String transactionId;
    private LocalDateTime paymentDate;
}
