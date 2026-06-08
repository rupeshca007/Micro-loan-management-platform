package com.loan.loan.service;

import com.loan.loan.client.NotificationClient;
import com.loan.loan.client.UserClient;
import com.loan.loan.dto.*;
import com.loan.loan.exception.ResourceNotFoundException;
import com.loan.loan.model.EmiSchedule;
import com.loan.loan.model.EmiStatus;
import com.loan.loan.model.LoanApplication;
import com.loan.loan.model.LoanStatus;
import com.loan.loan.repository.EmiScheduleRepository;
import com.loan.loan.repository.LoanApplicationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class LoanService {

    private final LoanApplicationRepository loanApplicationRepository;
    private final EmiScheduleRepository emiScheduleRepository;
    private final UserClient userClient;
    private final NotificationClient notificationClient;
    private final AuditLogService auditLogService;

    @Transactional
    public LoanResponse applyLoan(LoanApplyRequest request) {
        // Validate user via Feign
        UserDto userDto;
        try {
            userDto = userClient.getUserById(request.getUserId());
        } catch (Exception ex) {
            throw new ResourceNotFoundException("User not found in authentication registry");
        }

        if (!"ACTIVE".equalsIgnoreCase(userDto.getStatus())) {
            throw new IllegalArgumentException("User status must be ACTIVE to apply for a loan");
        }

        // Default interest rate of 10.5%
        BigDecimal interestRate = BigDecimal.valueOf(10.50);

        LoanApplication loan = LoanApplication.builder()
                .userId(request.getUserId())
                .amount(request.getAmount())
                .tenure(request.getTenure())
                .interestRate(interestRate)
                .status(LoanStatus.PENDING)
                .build();

        LoanApplication savedLoan = loanApplicationRepository.save(loan);

        // Audit Logging
        auditLogService.log("Loan", "LOAN_APPLIED", savedLoan.getId(), null, 
                String.format("User: %d, Amount: %s, Tenure: %d months", savedLoan.getUserId(), savedLoan.getAmount(), savedLoan.getTenure()));

        return mapToResponse(savedLoan, new ArrayList<>());
    }

    public LoanResponse getLoanDetails(Long id) {
        LoanApplication loan = loanApplicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Loan application not found"));
        List<EmiSchedule> emiSchedules = emiScheduleRepository.findByLoanIdOrderByInstallmentNumberAsc(id);
        return mapToResponse(loan, emiSchedules);
    }

    public List<LoanResponse> getLoansByUserId(Long userId) {
        return loanApplicationRepository.findByUserId(userId).stream()
                .map(loan -> {
                    List<EmiSchedule> emiSchedules = emiScheduleRepository.findByLoanIdOrderByInstallmentNumberAsc(loan.getId());
                    return mapToResponse(loan, emiSchedules);
                })
                .collect(Collectors.toList());
    }

    public List<LoanResponse> getAllLoans() {
        return loanApplicationRepository.findAll().stream()
                .map(loan -> {
                    List<EmiSchedule> emiSchedules = emiScheduleRepository.findByLoanIdOrderByInstallmentNumberAsc(loan.getId());
                    return mapToResponse(loan, emiSchedules);
                })
                .collect(Collectors.toList());
    }

    @Transactional
    public LoanResponse approveLoan(Long id) {
        LoanApplication loan = loanApplicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Loan application not found"));

        if (loan.getStatus() != LoanStatus.PENDING) {
            throw new IllegalArgumentException("Only PENDING loan applications can be approved");
        }

        String oldStatus = loan.getStatus().name();
        loan.setStatus(LoanStatus.APPROVED);
        LoanApplication approvedLoan = loanApplicationRepository.save(loan);

        // Calculate EMI using monthly compounding formula
        // EMI = [P x R x (1+R)^N]/[(1+R)^N - 1]
        BigDecimal principal = approvedLoan.getAmount();
        BigDecimal annualRate = approvedLoan.getInterestRate();
        int months = approvedLoan.getTenure();

        BigDecimal monthlyRate = annualRate.divide(BigDecimal.valueOf(1200), 10, RoundingMode.HALF_UP);
        BigDecimal emiAmount;

        if (monthlyRate.compareTo(BigDecimal.ZERO) == 0) {
            emiAmount = principal.divide(BigDecimal.valueOf(months), 2, RoundingMode.HALF_UP);
        } else {
            BigDecimal onePlusRToN = monthlyRate.add(BigDecimal.ONE).pow(months);
            BigDecimal numerator = principal.multiply(monthlyRate).multiply(onePlusRToN);
            BigDecimal denominator = onePlusRToN.subtract(BigDecimal.ONE);
            emiAmount = numerator.divide(denominator, 2, RoundingMode.HALF_UP);
        }

        // Generate EMI Schedule
        List<EmiSchedule> emiSchedules = new ArrayList<>();
        LocalDate today = LocalDate.now();
        for (int i = 1; i <= months; i++) {
            EmiSchedule schedule = EmiSchedule.builder()
                    .loanId(approvedLoan.getId())
                    .installmentNumber(i)
                    .dueAmount(emiAmount)
                    .dueDate(today.plusMonths(i))
                    .paidAmount(BigDecimal.ZERO)
                    .status(EmiStatus.UNPAID)
                    .build();
            emiSchedules.add(emiScheduleRepository.save(schedule));
        }

        // Audit Logging
        auditLogService.log("Loan", "LOAN_APPROVED", approvedLoan.getId(), oldStatus, LoanStatus.APPROVED.name());

        // Notify user via notification-service
        try {
            UserDto userDto = userClient.getUserById(approvedLoan.getUserId());
            NotificationRequest notification = NotificationRequest.builder()
                    .recipient(userDto.getEmail())
                    .event("LOAN_APPROVED")
                    .message(String.format("Congratulations %s, your loan of amount %s has been approved! Monthly EMI: %s for %d months.", 
                            userDto.getName(), approvedLoan.getAmount(), emiAmount, months))
                    .build();
            notificationClient.sendNotification(notification);
        } catch (Exception ex) {
            // Log notify failure but don't roll back transaction
        }

        return mapToResponse(approvedLoan, emiSchedules);
    }

    @Transactional
    public LoanResponse rejectLoan(Long id) {
        LoanApplication loan = loanApplicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Loan application not found"));

        if (loan.getStatus() != LoanStatus.PENDING) {
            throw new IllegalArgumentException("Only PENDING loan applications can be rejected");
        }

        String oldStatus = loan.getStatus().name();
        loan.setStatus(LoanStatus.REJECTED);
        LoanApplication rejectedLoan = loanApplicationRepository.save(loan);

        auditLogService.log("Loan", "LOAN_REJECTED", rejectedLoan.getId(), oldStatus, LoanStatus.REJECTED.name());

        return mapToResponse(rejectedLoan, new ArrayList<>());
    }

    @Transactional
    public LoanResponse freezeLoan(Long id) {
        LoanApplication loan = loanApplicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Loan application not found"));

        String oldStatus = loan.getStatus().name();
        loan.setStatus(LoanStatus.FROZEN);
        LoanApplication frozenLoan = loanApplicationRepository.save(loan);

        auditLogService.log("Loan", "LOAN_FROZEN", frozenLoan.getId(), oldStatus, LoanStatus.FROZEN.name());

        return mapToResponse(frozenLoan, emiScheduleRepository.findByLoanIdOrderByInstallmentNumberAsc(id));
    }

    @Transactional
    public RepaymentResponse processRepayment(Long id, BigDecimal amount) {
        LoanApplication loan = loanApplicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Loan application not found"));

        if (loan.getStatus() == LoanStatus.FROZEN) {
            throw new IllegalArgumentException("Cannot process payments on frozen loan accounts");
        }
        if (loan.getStatus() == LoanStatus.REJECTED || loan.getStatus() == LoanStatus.PENDING) {
            throw new IllegalArgumentException("Payments can only be processed on approved/active loans");
        }
        if (loan.getStatus() == LoanStatus.CLOSED) {
            return RepaymentResponse.builder()
                    .success(true)
                    .message("Loan is already fully repaid and closed")
                    .remainingDue(BigDecimal.ZERO)
                    .build();
        }

        List<EmiSchedule> unpaidSchedules = emiScheduleRepository.findByLoanIdOrderByInstallmentNumberAsc(id).stream()
                .filter(s -> s.getStatus() == EmiStatus.UNPAID)
                .collect(Collectors.toList());

        BigDecimal remainingPayment = amount;
        BigDecimal totalRemainingDue = BigDecimal.ZERO;

        for (EmiSchedule emi : unpaidSchedules) {
            BigDecimal emiDue = emi.getDueAmount().subtract(emi.getPaidAmount());
            if (remainingPayment.compareTo(BigDecimal.ZERO) > 0) {
                if (remainingPayment.compareTo(emiDue) >= 0) {
                    remainingPayment = remainingPayment.subtract(emiDue);
                    emi.setPaidAmount(emi.getDueAmount());
                    emi.setStatus(EmiStatus.PAID);
                    emi.setPaymentDate(LocalDateTime.now());
                } else {
                    emi.setPaidAmount(emi.getPaidAmount().add(remainingPayment));
                    remainingPayment = BigDecimal.ZERO;
                }
                emiScheduleRepository.save(emi);
            }
            totalRemainingDue = totalRemainingDue.add(emi.getDueAmount().subtract(emi.getPaidAmount()));
        }

        // Check if fully closed
        boolean allPaid = emiScheduleRepository.findByLoanId(id).stream()
                .allMatch(s -> s.getStatus() == EmiStatus.PAID);

        if (allPaid) {
            String oldStatus = loan.getStatus().name();
            loan.setStatus(LoanStatus.CLOSED);
            loanApplicationRepository.save(loan);
            auditLogService.log("Loan", "LOAN_CLOSED", id, oldStatus, LoanStatus.CLOSED.name());

            try {
                UserDto userDto = userClient.getUserById(loan.getUserId());
                NotificationRequest notification = NotificationRequest.builder()
                        .recipient(userDto.getEmail())
                        .event("LOAN_CLOSED")
                        .message(String.format("Congratulations %s, your loan has been fully paid and is now closed.", userDto.getName()))
                        .build();
                notificationClient.sendNotification(notification);
            } catch (Exception ex) {
                // Log notification failure
            }
        }

        return RepaymentResponse.builder()
                .success(true)
                .message("Payment applied successfully")
                .remainingDue(totalRemainingDue)
                .build();
    }

    private LoanResponse mapToResponse(LoanApplication loan, List<EmiSchedule> schedules) {
        List<EmiScheduleResponse> emiResponses = schedules.stream()
                .map(s -> EmiScheduleResponse.builder()
                        .id(s.getId())
                        .installmentNumber(s.getInstallmentNumber())
                        .dueAmount(s.getDueAmount())
                        .dueDate(s.getDueDate())
                        .paidAmount(s.getPaidAmount())
                        .status(s.getStatus().name())
                        .paymentDate(s.getPaymentDate())
                        .build())
                .collect(Collectors.toList());

        return LoanResponse.builder()
                .loanId(loan.getId())
                .userId(loan.getUserId())
                .amount(loan.getAmount())
                .tenure(loan.getTenure())
                .interestRate(loan.getInterestRate())
                .status(loan.getStatus().name())
                .createdAt(loan.getCreatedAt())
                .emiSchedules(emiResponses)
                .build();
    }
}
