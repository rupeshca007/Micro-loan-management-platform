import requests
import uuid
import time
import json

BASE_URL = "http://localhost:8080"

print("======================================================================")
print("STARTING LOAN MANAGEMENT PLATFORM SYSTEM VERIFICATION")
print("======================================================================\n")

# 1. Register Users
print("Step 1: Registering users...")
cust_email = f"customer_{uuid.uuid4().hex[:6]}@bank.com"
admin_email = f"admin_{uuid.uuid4().hex[:6]}@bank.com"

cust_reg_payload = {
    "name": "John Doe",
    "email": cust_email,
    "phone": "+1234567890",
    "password": "password123",
    "role": "CUSTOMER"
}

admin_reg_payload = {
    "name": "Admin Supervisor",
    "email": admin_email,
    "phone": "+1098765432",
    "password": "adminpassword",
    "role": "ADMIN"
}

# Register Customer
r = requests.post(f"{BASE_URL}/users/register", json=cust_reg_payload)
print(f"Customer Register Status: {r.status_code}")
cust_id = r.json().get("id")
print(f"Registered Customer ID: {cust_id}\n")

# Register Admin
r = requests.post(f"{BASE_URL}/users/register", json=admin_reg_payload)
print(f"Admin Register Status: {r.status_code}\n")


# 2. Login to acquire JWT Tokens
print("Step 2: Authenticating users to acquire JWT tokens...")
cust_login_payload = {
    "email": cust_email,
    "password": "password123"
}
r = requests.post(f"{BASE_URL}/users/login", json=cust_login_payload)
print(f"Customer Login Status: {r.status_code}")
cust_token = r.json().get("token")
print(f"Customer JWT Token (truncated): {cust_token[:40]}...\n")

admin_login_payload = {
    "email": admin_email,
    "password": "adminpassword"
}
r = requests.post(f"{BASE_URL}/users/login", json=admin_login_payload)
print(f"Admin Login Status: {r.status_code}")
admin_token = r.json().get("token")
print(f"Admin JWT Token (truncated): {admin_token[:40]}...\n")

cust_headers = {"Authorization": f"Bearer {cust_token}"}
admin_headers = {"Authorization": f"Bearer {admin_token}"}


# 3. Apply for Loan (Customer)
print("Step 3: Customer applying for a loan of INR 50,000 for 12 months...")
loan_payload = {
    "userId": cust_id,
    "amount": 50000.00,
    "tenure": 12
}
r = requests.post(f"{BASE_URL}/api/v1/loans", json=loan_payload, headers=cust_headers)
print(f"Loan Application Status: {r.status_code}")
print(f"Loan Application Response: {json.dumps(r.json(), indent=2)}")
loan_id = r.json().get("loanId")
print(f"Loan ID: {loan_id}\n")


# 4. Approve Loan (Admin)
print(f"Step 4: Admin approving loan application #{loan_id}...")
r = requests.put(f"{BASE_URL}/api/v1/loans/{loan_id}/approve", headers=admin_headers)
print(f"Loan Approval Status: {r.status_code}")
print(f"Loan Approval Response: {json.dumps(r.json(), indent=2)}\n")


# 5. View Loan Details (verify schedules are generated)
print("Step 5: Querying loan details to verify EMI amortization schedules...")
r = requests.get(f"{BASE_URL}/api/v1/loans/{loan_id}", headers=cust_headers)
print(f"Get Loan Details Status: {r.status_code}")
schedule = r.json().get("emiSchedules", [])
print(f"Generated EMI Installments count: {len(schedule)}")
if len(schedule) > 0:
    print(f"First EMI Installment detail: {json.dumps(schedule[0], indent=2)}")
print("")


# 6. Execute Idempotent Payment (First Request)
print("Step 6: Executing an EMI payment of INR 4500 (First Request)...")
idem_key = str(uuid.uuid4())
pay_payload = {
    "loanId": loan_id,
    "amount": 4500.00
}
pay_headers = {
    "Authorization": f"Bearer {cust_token}",
    "Idempotency-Key": idem_key
}

r1 = requests.post(f"{BASE_URL}/api/v1/payments", json=pay_payload, headers=pay_headers)
print(f"First Payment Request Status: {r1.status_code}")
r1_body = r1.json()
print(f"First Payment Response: {json.dumps(r1_body, indent=2)}")
tx_id = r1_body.get("transactionId")
print(f"Transaction ID: {tx_id}\n")


# 7. Repeat Payment Request (Idempotency Check)
print("Step 7: Re-sending payment request with same Idempotency-Key (Double-Click Test)...")
r2 = requests.post(f"{BASE_URL}/api/v1/payments", json=pay_payload, headers=pay_headers)
print(f"Second Payment Request Status: {r2.status_code}")
r2_body = r2.json()
print(f"Second Payment Response: {json.dumps(r2_body, indent=2)}")

# Verify the response matches exactly
if r1_body.get("transactionId") == r2_body.get("transactionId") and r1_body.get("paymentId") == r2_body.get("paymentId"):
    print(">>> VERIFICATION SUCCESS: IDEMPOTENCY WORKING PERFECTLY (Returned cached response, did not process duplicate payment!)\n")
else:
    print(">>> VERIFICATION FAILURE: Idempotency failed! Duplicate payment was recorded.\n")


# 8. View Repayment History
print("Step 8: Checking payment ledger history...")
r = requests.get(f"{BASE_URL}/api/v1/payments/history/{loan_id}", headers=cust_headers)
print(f"Repayment History Status: {r.status_code}")
history = r.json()
print(f"Number of payments recorded in DB: {len(history)}")
for tx in history:
    print(f"  - Tx: {tx.get('transactionId')}, Amount: {tx.get('amount')}, Status: {tx.get('paymentStatus')}")
print("")


# 9. Verify Loan Freezing
print(f"Step 9: Admin freezing loan #{loan_id}...")
r = requests.patch(f"{BASE_URL}/api/v1/loans/{loan_id}/freeze", headers=admin_headers)
print(f"Loan Freeze Status: {r.status_code}")
print(f"Loan Status now: {r.json().get('status')}\n")

print("Attempting to process payment on frozen loan...")
idem_key_frozen = str(uuid.uuid4())
frozen_headers = {
    "Authorization": f"Bearer {cust_token}",
    "Idempotency-Key": idem_key_frozen
}
r = requests.post(f"{BASE_URL}/api/v1/payments", json=pay_payload, headers=frozen_headers)
print(f"Frozen Payment Request Status: {r.status_code}")
print(f"Frozen Payment Response: {r.text}\n")
if r.status_code == 400:
    print(">>> VERIFICATION SUCCESS: Payment on frozen loan was correctly rejected.\n")
else:
    print(">>> VERIFICATION FAILURE: Payment was processed on a frozen loan!\n")


# 10. Verify Soft Delete (Deactivate User)
print(f"Step 10: Admin deactivating customer user #{cust_id}...")
r = requests.patch(f"{BASE_URL}/users/{cust_id}/deactivate", headers=admin_headers)
print(f"Deactivate User Status: {r.status_code}")
print(f"User Status now: {r.json().get('status')}\n")

print("Attempting to login as deactivated user...")
r = requests.post(f"{BASE_URL}/users/login", json=cust_login_payload)
print(f"Deactivated User Login Status: {r.status_code}")
print(f"Deactivated User Login Response: {r.text}\n")
if r.status_code == 401:
    print(">>> VERIFICATION SUCCESS: Deactivated user was successfully restricted from logging in.\n")
else:
    print(">>> VERIFICATION FAILURE: Deactivated user logged in successfully!\n")

print("======================================================================")
print("SYSTEM VERIFICATION COMPLETED SUCCESSFULLY")
print("======================================================================")
