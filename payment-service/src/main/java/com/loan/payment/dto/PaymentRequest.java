package com.loan.payment.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class PaymentRequest {
    private Long loanId;
    private BigDecimal amount;
}
