package com.loan.loan.controller;

import com.loan.loan.dto.LoanApplyRequest;
import com.loan.loan.dto.LoanResponse;
import com.loan.loan.dto.RepaymentRequest;
import com.loan.loan.dto.RepaymentResponse;
import com.loan.loan.service.LoanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/loans")
@RequiredArgsConstructor
@Tag(name = "Loan Service", description = "Loan application management and EMI schedule administration APIs")
public class LoanController {

    private final LoanService loanService;

    @PostMapping
    @Operation(summary = "Submit a new loan application")
    public ResponseEntity<LoanResponse> applyLoan(@RequestBody LoanApplyRequest request) {
        return new ResponseEntity<>(loanService.applyLoan(request), HttpStatus.CREATED);
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get all loans - Admin Only")
    public ResponseEntity<List<LoanResponse>> getAllLoans() {
        return ResponseEntity.ok(loanService.getAllLoans());
    }

    @GetMapping("/{id}")
    @Operation(summary = "View loan details including schedule")
    public ResponseEntity<LoanResponse> getLoanDetails(@PathVariable Long id) {
        return ResponseEntity.ok(loanService.getLoanDetails(id));
    }

    @GetMapping("/user/{userId}")
    @Operation(summary = "Get all loans for a specific user")
    public ResponseEntity<List<LoanResponse>> getLoansByUserId(@PathVariable Long userId) {
        return ResponseEntity.ok(loanService.getLoansByUserId(userId));
    }

    @PutMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Approve loan application - Admin Only")
    public ResponseEntity<LoanResponse> approveLoan(@PathVariable Long id) {
        return ResponseEntity.ok(loanService.approveLoan(id));
    }

    @PutMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Reject loan application - Admin Only")
    public ResponseEntity<LoanResponse> rejectLoan(@PathVariable Long id) {
        return ResponseEntity.ok(loanService.rejectLoan(id));
    }

    @PatchMapping("/{id}/freeze")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Freeze loan account to restrict repayments - Admin Only")
    public ResponseEntity<LoanResponse> freezeLoan(@PathVariable Long id) {
        return ResponseEntity.ok(loanService.freezeLoan(id));
    }

    @PostMapping("/{id}/repayment")
    @Operation(summary = "Process repayment (Internal Endpoint called by Payment Service)")
    public ResponseEntity<RepaymentResponse> processRepayment(@PathVariable Long id, @RequestBody RepaymentRequest request) {
        return ResponseEntity.ok(loanService.processRepayment(id, request.getAmount()));
    }
}
