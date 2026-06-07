package com.loan.payment.client;

import com.loan.payment.dto.LoanDto;
import com.loan.payment.dto.RepaymentRequest;
import com.loan.payment.dto.RepaymentResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "loan-service")
public interface LoanClient {

    @GetMapping("/api/v1/loans/{id}")
    LoanDto getLoanDetails(@PathVariable("id") Long id);

    @PostMapping("/api/v1/loans/{id}/repayment")
    RepaymentResponse processRepayment(@PathVariable("id") Long id, @RequestBody RepaymentRequest request);
}
