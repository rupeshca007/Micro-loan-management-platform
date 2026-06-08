package com.loan.user.service;

import com.loan.user.dto.LoginRequest;
import com.loan.user.dto.LoginResponse;
import com.loan.user.dto.RegisterRequest;
import com.loan.user.dto.UserResponse;
import com.loan.user.exception.ResourceNotFoundException;
import com.loan.user.exception.UnauthorizedException;
import com.loan.user.model.User;
import com.loan.user.model.UserRole;
import com.loan.user.model.UserStatus;
import com.loan.user.repository.UserRepository;
import com.loan.user.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final AuditLogService auditLogService;

    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("Email is already registered");
        }

        UserRole role = request.getRole() != null ? request.getRole() : UserRole.CUSTOMER;

        User user = User.builder()
                .name(request.getName())
                .email(request.getEmail())
                .phone(request.getPhone())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(role)
                .status(UserStatus.ACTIVE)
                .build();

        User savedUser = userRepository.save(user);

        // Audit Logging
        auditLogService.log("User", "USER_REGISTER", savedUser.getId(), null, 
                String.format("Name: %s, Email: %s, Role: %s", savedUser.getName(), savedUser.getEmail(), savedUser.getRole()));

        return mapToResponse(savedUser);
    }

    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));

        if (user.getStatus() == UserStatus.BLOCKED) {
            throw new UnauthorizedException("Your account is blocked. Please contact support.");
        }
        if (user.getStatus() == UserStatus.INACTIVE) {
            throw new UnauthorizedException("Your account is inactive. Please register or activate.");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        String token = tokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole().name());

        return LoginResponse.builder()
                .token(token)
                .userId(user.getId())
                .email(user.getEmail())
                .role(user.getRole().name())
                .build();
    }

    public UserResponse getProfile(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return mapToResponse(user);
    }

    public UserResponse getUserById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        return mapToResponse(user);
    }

    @Transactional
    public UserResponse deactivateUser(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String oldStatus = user.getStatus().name();
        user.setStatus(UserStatus.INACTIVE);
        User updatedUser = userRepository.save(user);

        auditLogService.log("User", "USER_DEACTIVATE", id, oldStatus, UserStatus.INACTIVE.name());

        return mapToResponse(updatedUser);
    }

    @Transactional
    public UserResponse updateStatus(Long id, UserStatus status) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String oldStatus = user.getStatus().name();
        user.setStatus(status);
        User updatedUser = userRepository.save(user);

        auditLogService.log("User", "USER_STATUS_CHANGE", id, oldStatus, status.name());

        return mapToResponse(updatedUser);
    }

    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    private UserResponse mapToResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole().name())
                .status(user.getStatus().name())
                .createdAt(user.getCreatedAt())
                .build();
    }
}
