package com.loan.loan.service;

import com.loan.loan.model.AuditLog;
import com.loan.loan.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public void log(String entity, String action, Long entityId, String oldValue, String newValue) {
        AuditLog log = AuditLog.builder()
                .entity(entity)
                .action(action)
                .entityId(entityId)
                .oldValue(oldValue)
                .newValue(newValue)
                .build();
        auditLogRepository.save(log);
    }
}
