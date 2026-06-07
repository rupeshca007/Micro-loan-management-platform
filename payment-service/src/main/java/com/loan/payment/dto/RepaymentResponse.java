package com.loan.payment.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class RepaymentResponse {
    private boolean success;
    private String message;
    private BigDecimal remainingDue;
}
