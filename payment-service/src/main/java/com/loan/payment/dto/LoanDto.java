package com.loan.payment.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class LoanDto {
    private Long loanId;
    private Long userId;
    private BigDecimal amount;
    private String status;
}
