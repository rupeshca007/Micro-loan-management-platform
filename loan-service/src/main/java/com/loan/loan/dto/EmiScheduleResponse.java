package com.loan.loan.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmiScheduleResponse {
    private Long id;
    private Integer installmentNumber;
    private BigDecimal dueAmount;
    private LocalDate dueDate;
    private BigDecimal paidAmount;
    private String status;
    private LocalDateTime paymentDate;
}
