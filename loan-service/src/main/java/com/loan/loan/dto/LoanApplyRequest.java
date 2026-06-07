package com.loan.loan.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class LoanApplyRequest {
    private Long userId;
    private BigDecimal amount;
    private Integer tenure; // in months
}
