package com.loan.user.dto;

import com.loan.user.model.UserRole;
import lombok.Data;

@Data
public class RegisterRequest {
    private String name;
    private String email;
    private String phone;
    private String password;
    private UserRole role; // OPTIONAL, defaults to CUSTOMER
}
