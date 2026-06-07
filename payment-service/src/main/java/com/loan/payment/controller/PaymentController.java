package com.loan.payment.controller;

import com.loan.payment.dto.PaymentRequest;
import com.loan.payment.dto.PaymentResponse;
import com.loan.payment.model.Payment;
import com.loan.payment.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
@Tag(name = "Payment Service", description = "Loan repayment and transaction tracking APIs")
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping
    @Operation(summary = "Submit an EMI payment with idempotency key")
    public ResponseEntity<PaymentResponse> processPayment(
            @RequestHeader(value = "Idempotency-Key", required = true) String idempotencyKey,
            @RequestBody PaymentRequest request) {
        return ResponseEntity.ok(paymentService.processPayment(idempotencyKey, request));
    }

    @GetMapping("/history/{loanId}")
    @Operation(summary = "View payment repayment history for a loan")
    public ResponseEntity<List<Payment>> getRepaymentHistory(@PathVariable Long loanId) {
        return ResponseEntity.ok(paymentService.getRepaymentHistory(loanId));
    }
}
