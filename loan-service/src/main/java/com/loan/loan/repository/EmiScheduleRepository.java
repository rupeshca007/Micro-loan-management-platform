package com.loan.loan.repository;

import com.loan.loan.model.EmiSchedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EmiScheduleRepository extends JpaRepository<EmiSchedule, Long> {
    List<EmiSchedule> findByLoanId(Long loanId);
    List<EmiSchedule> findByLoanIdOrderByInstallmentNumberAsc(Long loanId);
}
