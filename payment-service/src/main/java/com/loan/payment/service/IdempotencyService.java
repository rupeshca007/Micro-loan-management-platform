package com.loan.payment.service;

import com.loan.payment.model.Idempotency;
import com.loan.payment.repository.IdempotencyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class IdempotencyService {

    private final IdempotencyRepository idempotencyRepository;

    @Transactional(readOnly = true)
    public Optional<Idempotency> findKey(String key) {
        return idempotencyRepository.findById(key);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reserveKey(String key) {
        if (idempotencyRepository.existsById(key)) {
            throw new IllegalArgumentException("Key already reserved or processed");
        }
        Idempotency reservation = Idempotency.builder()
                .idempotencyKey(key)
                .responseStatus(202)
                .responseBody("IN_PROGRESS")
                .build();
        idempotencyRepository.saveAndFlush(reservation);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void commitKey(String key, String responseBody, int status) {
        Idempotency record = idempotencyRepository.findById(key)
                .orElse(new Idempotency());
        record.setIdempotencyKey(key);
        record.setResponseStatus(status);
        record.setResponseBody(responseBody);
        idempotencyRepository.saveAndFlush(record);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void releaseKey(String key) {
        idempotencyRepository.deleteById(key);
    }
}
