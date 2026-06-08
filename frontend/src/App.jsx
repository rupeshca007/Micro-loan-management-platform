import React, { useState, useEffect } from 'react';
import { 
  Building, User, Shield, Key, AlertTriangle, CheckCircle, 
  ArrowRight, Landmark, Calendar, RefreshCw, LogOut, Info, Lock
} from 'lucide-react';

const API_BASE = 'http://localhost:8080';

export default function App() {
  // Auth state
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [userRole, setUserRole] = useState(localStorage.getItem('userRole') || '');
  const [userEmail, setUserEmail] = useState(localStorage.getItem('userEmail') || '');
  const [userId, setUserId] = useState(localStorage.getItem('userId') || '');
  
  // Navigation / Tabs
  const [authTab, setAuthTab] = useState('login'); // login / register
  const [activeView, setActiveView] = useState('loans'); // loans / apply (for Customer), pending / users (for Admin)

  // Auth Form Inputs
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('CUSTOMER');

  // Customer Data
  const [loans, setLoans] = useState([]);
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [loanSchedule, setLoanSchedule] = useState([]);
  
  // Apply Loan Form Inputs
  const [applyAmount, setApplyAmount] = useState(50000);
  const [applyTenure, setApplyTenure] = useState(12);

  // Repayment Panel State
  const [repaymentAmount, setRepaymentAmount] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [autoGenKey, setAutoGenKey] = useState(true);

  // Admin Data
  const [pendingLoans, setPendingLoans] = useState([]);
  const [users, setUsers] = useState([]);

  // Alerts & Loading
  const [alert, setAlert] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  // Auto-generate Idempotency-Key on panel open or toggling autoGen
  useEffect(() => {
    if (autoGenKey) {
      regenerateIdempotencyKey();
    }
  }, [autoGenKey, selectedLoan]);

  // Load dashboards on authentication
  useEffect(() => {
    if (token) {
      if (userRole === 'CUSTOMER') {
        fetchCustomerLoans();
      } else if (userRole === 'ADMIN') {
        fetchPendingLoans();
        fetchUsers();
      }
    }
  }, [token, userRole]);

  // Alert handler
  const showAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => setAlert({ type: '', message: '' }), 8000);
  };

  const regenerateIdempotencyKey = () => {
    const uuid = 'idem-' + Math.random().toString(36).substring(2, 15) + '-' + Date.now().toString().slice(-4);
    setIdempotencyKey(uuid);
  };

  // Auth Operations
  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
          role: regRole
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Registration failed');
      showAlert('success', 'User registered successfully! Please login.');
      setAuthTab('login');
      // Reset registration form
      setRegName(''); setRegEmail(''); setRegPhone(''); setRegPassword('');
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      
      // Save credentials
      localStorage.setItem('token', data.token);
      localStorage.setItem('userRole', data.role);
      localStorage.setItem('userEmail', data.email);
      localStorage.setItem('userId', data.userId);
      
      setToken(data.token);
      setUserRole(data.role);
      setUserEmail(data.email);
      setUserId(data.userId);
      
      showAlert('success', `Welcome back, ${data.email}!`);
      // Reset login form
      setLoginEmail(''); setLoginPassword('');
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setToken('');
    setUserRole('');
    setUserEmail('');
    setUserId('');
    setLoans([]);
    setPendingLoans([]);
    setUsers([]);
    setSelectedLoan(null);
    showAlert('success', 'Logged out successfully.');
  };

  // Customer Operations
  const fetchCustomerLoans = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans/user/${userId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setLoans(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error fetching loans:", err);
    }
  };

  const handleApplyLoan = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: parseInt(userId),
          amount: parseFloat(applyAmount),
          tenure: parseInt(applyTenure)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Loan application failed');
      
      showAlert('success', `Loan application for INR ${applyAmount} submitted successfully! Status: PENDING.`);
      fetchCustomerLoans();
      setActiveView('loans');
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  const viewLoanDetails = async (loan) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans/${loan.loanId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedLoan(data);
        setLoanSchedule(data.emiSchedules || []);
        
        // Pre-fill next due EMI amount
        const nextDue = data.emiSchedules.find(emi => emi.status === 'UNPAID');
        if (nextDue) {
          setRepaymentAmount(nextDue.dueAmount);
        } else {
          setRepaymentAmount('');
        }
      }
    } catch (err) {
      showAlert('danger', 'Error loading schedule details');
    }
  };

  const handleProcessRepayment = async (e) => {
    e.preventDefault();
    setPaymentLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Idempotency-Key': idempotencyKey
        },
        body: JSON.stringify({
          loanId: selectedLoan.loanId,
          amount: parseFloat(repaymentAmount)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Repayment failed');
      
      showAlert('success', `Repayment of INR ${repaymentAmount} Succeeded! TxId: ${data.transactionId}`);
      
      // Auto regenerate key for the next potential payment
      if (autoGenKey) {
        regenerateIdempotencyKey();
      }
      
      // Refresh current details
      viewLoanDetails(selectedLoan);
      fetchCustomerLoans();
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setPaymentLoading(false);
    }
  };

  // Admin Operations
  const fetchPendingLoans = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setPendingLoans(data.filter(l => l.status === 'PENDING'));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setUsers(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleApproveLoan = async (loanId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans/${loanId}/approve`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Approval failed');
      }
      showAlert('success', `Loan application #${loanId} approved and EMI schedule generated!`);
      fetchPendingLoans();
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRejectLoan = async (loanId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans/${loanId}/reject`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Rejection failed');
      }
      showAlert('success', `Loan application #${loanId} rejected.`);
      fetchPendingLoans();
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeactivateUser = async (userUserId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/users/${userUserId}/deactivate`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Deactivation failed');
      }
      showAlert('success', `Customer user #${userUserId} deactivated (soft-deleted).`);
      fetchUsers();
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFreezeLoan = async (loanId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/loans/${loanId}/freeze`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Freeze failed');
      }
      showAlert('success', `Loan account #${loanId} frozen for fraud prevention.`);
      fetchPendingLoans();
    } catch (err) {
      showAlert('danger', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Real-time EMI Calculator
  const calculateEstimatedEmi = () => {
    const P = parseFloat(applyAmount);
    const r = 10.5 / 12 / 100; // 10.5% annual rate
    const n = parseInt(applyTenure);
    if (isNaN(P) || P <= 0) return '0.00';
    const onePlusRToN = Math.pow(1 + r, n);
    const emi = (P * r * onePlusRToN) / (onePlusRToN - 1);
    return emi.toFixed(2);
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Alert Banner */}
      {alert.message && (
        <div style={{ position: 'fixed', top: '20px', right: '20px', zIndex: 1100, maxWidth: '400px' }}>
          <div className={`alert alert-${alert.type} glass-panel`}>
            {alert.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
            <span>{alert.message}</span>
          </div>
        </div>
      )}

      {/* Auth view */}
      {!token ? (
        <div className="auth-container glass-panel" style={{ marginTop: '8%' }}>
          <h1 className="brand-title">LENDGRID</h1>
          <p className="brand-subtitle">Micro Loan Management Platform</p>
          
          <div className="tabs-header">
            <button 
              className={`tab-btn ${authTab === 'login' ? 'active' : ''}`}
              onClick={() => setAuthTab('login')}
            >
              Sign In
            </button>
            <button 
              className={`tab-btn ${authTab === 'register' ? 'active' : ''}`}
              onClick={() => setAuthTab('register')}
            >
              Register Account
            </button>
          </div>

          {authTab === 'login' ? (
            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input 
                  type="email" 
                  required 
                  className="form-input" 
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@email.com"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input 
                  type="password" 
                  required 
                  className="form-input" 
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
                {loading ? <RefreshCw className="animate-spin" size={18} /> : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input 
                  type="text" 
                  required 
                  className="form-input" 
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="John Doe"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input 
                  type="email" 
                  required 
                  className="form-input" 
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="john@email.com"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input 
                  type="tel" 
                  required 
                  className="form-input" 
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+1 (234) 567-890"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input 
                  type="password" 
                  required 
                  className="form-input" 
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Account Role</label>
                <select 
                  className="form-select"
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value)}
                >
                  <option value="CUSTOMER">Customer (Borrower)</option>
                  <option value="ADMIN">Administrator (Lender)</option>
                </select>
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
                {loading ? <RefreshCw className="animate-spin" size={18} /> : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      ) : (
        /* Logged In Dashboard View */
        <div className="flex flex-col min-h-screen">
          {/* Header */}
          <header className="app-header">
            <div className="header-brand">
              <Landmark size={24} />
              <span>LENDGRID</span>
              <span className="badge badge-active" style={{ fontSize: '0.65rem' }}>Core V1</span>
            </div>
            
            <div className="user-tag">
              <div className="flex flex-col text-right">
                <span className="font-semibold text-sm" style={{ color: 'white' }}>{userEmail}</span>
                <span className="text-xs" style={{ color: '#94A3B8' }}>Role: <b style={{ color: '#818CF8' }}>{userRole}</b></span>
              </div>
              <button className="btn-secondary" onClick={handleLogout} style={{ padding: '6px 12px', display: 'flex', gap: '4px' }}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          </header>

          {/* Main Dashboard body */}
          <div className="dashboard-grid">
            {/* Sidebar navigation */}
            <aside className="flex flex-col gap-4">
              <div className="glass-panel" style={{ padding: '1.25rem' }}>
                <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#94A3B8', textTransform: 'uppercase' }}>Navigation</h3>
                
                {userRole === 'CUSTOMER' ? (
                  <div className="flex flex-col gap-2">
                    <button 
                      className={`tab-btn text-left ${activeView === 'loans' ? 'active' : ''}`}
                      onClick={() => setActiveView('loans')}
                      style={{ textAlign: 'left', padding: '10px 14px' }}
                    >
                      My Loans
                    </button>
                    <button 
                      className={`tab-btn text-left ${activeView === 'apply' ? 'active' : ''}`}
                      onClick={() => setActiveView('apply')}
                      style={{ textAlign: 'left', padding: '10px 14px' }}
                    >
                      Apply For Loan
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button 
                      className={`tab-btn text-left ${activeView === 'pending' ? 'active' : ''}`}
                      onClick={() => { setActiveView('pending'); fetchPendingLoans(); }}
                      style={{ textAlign: 'left', padding: '10px 14px' }}
                    >
                      Pending Applications ({pendingLoans.length})
                    </button>
                    <button 
                      className={`tab-btn text-left ${activeView === 'users' ? 'active' : ''}`}
                      onClick={() => { setActiveView('users'); fetchUsers(); }}
                      style={{ textAlign: 'left', padding: '10px 14px' }}
                    >
                      User Management Directory
                    </button>
                  </div>
                )}
              </div>

              {/* Status info box */}
              <div className="glass-panel stat-card">
                <span className="stat-label">Database Mode</span>
                <span className="stat-value" style={{ fontSize: '1.15rem', color: '#10B981' }}>JPA Isolated (3NF)</span>
                <span className="text-xs" style={{ color: '#94A3B8', marginTop: '4px' }}>Decoupled Microservice schemas running on Docker Compose</span>
              </div>
            </aside>

            {/* Dashboard Content area */}
            <main className="glass-panel" style={{ padding: '2rem' }}>
              {/* Customer - Loans List */}
              {userRole === 'CUSTOMER' && activeView === 'loans' && (
                <div>
                  <div className="flex justify-between items-center" style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ margin: 0, fontWeight: 600 }}>My Loan Portfolio</h2>
                    <button className="btn-primary" onClick={() => setActiveView('apply')} style={{ padding: '8px 16px' }}>
                      New Application
                    </button>
                  </div>

                  {loans.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94A3B8' }}>
                      <Landmark size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
                      <p>You do not have any active or pending loan applications.</p>
                      <button className="btn-secondary" onClick={() => setActiveView('apply')} style={{ marginTop: '1rem' }}>
                        Submit First Application
                      </button>
                    </div>
                  ) : (
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Loan ID</th>
                            <th>Amount (INR)</th>
                            <th>Tenure</th>
                            <th>Interest Rate</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loans.map((loan) => (
                            <tr key={loan.loanId}>
                              <td><b>#{loan.loanId}</b></td>
                              <td>{loan.amount.toLocaleString()}</td>
                              <td>{loan.tenure} months</td>
                              <td>{loan.interestRate}%</td>
                              <td>
                                <span className={`badge badge-${loan.status.toLowerCase()}`}>
                                  {loan.status}
                                </span>
                              </td>
                              <td>
                                {loan.status === 'APPROVED' || loan.status === 'CLOSED' || loan.status === 'FROZEN' ? (
                                  <button className="btn-secondary" onClick={() => viewLoanDetails(loan)} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                                    View Schedule & Pay
                                  </button>
                                ) : (
                                  <span style={{ fontSize: '0.8rem', color: '#64748B' }}>Awaiting Approval</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Customer - Apply for Loan */}
              {userRole === 'CUSTOMER' && activeView === 'apply' && (
                <div style={{ maxWidth: '600px' }}>
                  <h2 style={{ marginBottom: '1.5rem', fontWeight: 600 }}>Apply for a New Loan</h2>
                  
                  <form onSubmit={handleApplyLoan} className="flex flex-col gap-4">
                    <div className="form-group">
                      <div className="flex justify-between items-center">
                        <label className="form-label">Loan Amount (INR)</label>
                        <span style={{ fontWeight: 700, color: '#818CF8' }}>INR {parseInt(applyAmount).toLocaleString()}</span>
                      </div>
                      <input 
                        type="range" 
                        min="5000" 
                        max="200000" 
                        step="5000"
                        className="form-input" 
                        value={applyAmount}
                        onChange={(e) => setApplyAmount(e.target.value)}
                      />
                      <div className="range-display">
                        <span>INR 5,000</span>
                        <span>INR 200,000</span>
                      </div>
                    </div>

                    <div className="form-group">
                      <div className="flex justify-between items-center">
                        <label className="form-label">Tenure (Months)</label>
                        <span style={{ fontWeight: 700, color: '#818CF8' }}>{applyTenure} Months</span>
                      </div>
                      <input 
                        type="range" 
                        min="3" 
                        max="36" 
                        step="3"
                        className="form-input" 
                        value={applyTenure}
                        onChange={(e) => setApplyTenure(e.target.value)}
                      />
                      <div className="range-display">
                        <span>3 Mos</span>
                        <span>36 Mos</span>
                      </div>
                    </div>

                    {/* EMI Calculation estimate card */}
                    <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '1.5rem', background: 'rgba(99, 102, 241, 0.05)', borderColor: 'rgba(99, 102, 241, 0.2)' }}>
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="stat-label">Estimated Monthly EMI</span>
                          <h4 style={{ margin: '4px 0 0 0', fontSize: '1.65rem', color: 'white', fontWeight: 700 }}>INR {calculateEstimatedEmi()}</h4>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span className="stat-label">Assessed Interest</span>
                          <div style={{ fontWeight: 600, color: '#10B981', fontSize: '1.1rem' }}>10.50% p.a.</div>
                        </div>
                      </div>
                      <p className="text-xs" style={{ color: '#94A3B8', margin: '10px 0 0 0', display: 'flex', gap: '4px', alignItems: 'center' }}>
                        <Info size={12} /> Amortized reducing balance formula. Actual values computed upon admin verification.
                      </p>
                    </div>

                    <div className="flex gap-4">
                      <button type="submit" className="btn-primary" style={{ flex: 1 }} disabled={loading}>
                        {loading ? <RefreshCw className="animate-spin" size={18} /> : 'Submit Application'}
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => setActiveView('loans')}>
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Admin - Pending Applications */}
              {userRole === 'ADMIN' && activeView === 'pending' && (
                <div>
                  <h2 style={{ marginBottom: '1.5rem', fontWeight: 600 }}>Pending Loan Verification Ledger</h2>
                  
                  {pendingLoans.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94A3B8' }}>
                      <CheckCircle size={48} style={{ color: '#10B981', opacity: 0.5, marginBottom: '1rem' }} />
                      <p>All loan applications are verified and processed!</p>
                    </div>
                  ) : (
                    <div className="table-container">
                      <table>
                        <thead>
                          <tr>
                            <th>Application ID</th>
                            <th>Customer ID</th>
                            <th>Requested Amount</th>
                            <th>Tenure</th>
                            <th>Interest Rate</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pendingLoans.map(loan => (
                            <tr key={loan.loanId}>
                              <td><b>#{loan.loanId}</b></td>
                              <td>Customer #{loan.userId}</td>
                              <td>INR {loan.amount.toLocaleString()}</td>
                              <td>{loan.tenure} Months</td>
                              <td>{loan.interestRate}%</td>
                              <td>
                                <span className="badge badge-pending">PENDING</span>
                              </td>
                              <td>
                                <div className="flex gap-2">
                                  <button className="btn-primary" onClick={() => handleApproveLoan(loan.loanId)} style={{ padding: '6px 12px', fontSize: '0.8rem', background: '#10B981', boxShadow: 'none' }} disabled={loading}>
                                    Approve
                                  </button>
                                  <button className="btn-secondary" onClick={() => handleRejectLoan(loan.loanId)} style={{ padding: '6px 12px', fontSize: '0.8rem', borderColor: '#F43F5E', color: '#F43F5E' }} disabled={loading}>
                                    Reject
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Admin - User Directory */}
              {userRole === 'ADMIN' && activeView === 'users' && (
                <div>
                  <h2 style={{ marginBottom: '1.5rem', fontWeight: 600 }}>Customer Administration Directory</h2>
                  
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>User ID</th>
                          <th>Name</th>
                          <th>Email Address</th>
                          <th>Phone</th>
                          <th>Status</th>
                          <th>Role</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map(u => (
                          <tr key={u.id}>
                            <td><b>#{u.id}</b></td>
                            <td>{u.name}</td>
                            <td>{u.email}</td>
                            <td>{u.phone}</td>
                            <td>
                              <span className={`badge badge-${u.status.toLowerCase()}`}>
                                {u.status}
                              </span>
                            </td>
                            <td>{u.role}</td>
                            <td>
                              {u.status === 'ACTIVE' ? (
                                <button className="btn-secondary" onClick={() => handleDeactivateUser(u.id)} style={{ padding: '6px 12px', fontSize: '0.8rem', borderColor: '#F43F5E', color: '#F43F5E' }} disabled={loading}>
                                  Deactivate (Soft Delete)
                                </button>
                              ) : (
                                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>No Actions Available</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </main>
          </div>

          {/* Customer Repayment & EMI Schedules Modal */}
          {selectedLoan && (
            <div className="modal-overlay" onClick={() => setSelectedLoan(null)}>
              <div className="modal-content glass-panel" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-center" style={{ marginBottom: '1.5rem' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 600 }}>Loan Account #{selectedLoan.loanId} Schedules</h3>
                    <div style={{ marginTop: '4px' }}>
                      <span className="text-xs text-slate-400" style={{ marginRight: '8px' }}>Amount: <b>INR {selectedLoan.amount.toLocaleString()}</b></span>
                      <span className="text-xs text-slate-400">Status: <b className={`badge badge-${selectedLoan.status.toLowerCase()}`} style={{ padding: '2px 6px', fontSize: '0.65rem' }}>{selectedLoan.status}</b></span>
                    </div>
                  </div>
                  <button className="btn-secondary" onClick={() => setSelectedLoan(null)} style={{ padding: '6px 12px' }}>
                    Close
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem' }}>
                  {/* Repayment Form Panel (Only shown if loan is not closed/frozen) */}
                  {selectedLoan.status === 'APPROVED' && (
                    <div className="glass-panel idem-card" style={{ padding: '1.5rem' }}>
                      <h4 style={{ margin: '0 0 1rem 0', fontWeight: 600, display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <Lock size={16} style={{ color: '#818CF8' }} /> Idempotent Repayment Terminal
                      </h4>

                      <form onSubmit={handleProcessRepayment} className="flex flex-col gap-3">
                        <div className="form-group">
                          <label className="form-label">Payment Amount (INR)</label>
                          <input 
                            type="number" 
                            required 
                            min="1"
                            step="0.01"
                            className="form-input" 
                            value={repaymentAmount}
                            onChange={(e) => setRepaymentAmount(e.target.value)}
                            placeholder="EMI Amount"
                          />
                        </div>

                        {/* Idempotency Demonstration configuration boxes */}
                        <div className="form-group">
                          <div className="flex justify-between items-center">
                            <label className="form-label">Idempotency-Key Header</label>
                            <label className="flex items-center gap-1 text-xs" style={{ cursor: 'pointer', color: '#94A3B8' }}>
                              <input 
                                type="checkbox" 
                                checked={autoGenKey} 
                                onChange={(e) => setAutoGenKey(e.target.checked)}
                              />
                              Auto-Generate Key
                            </label>
                          </div>
                          
                          <div className="idem-key-box">
                            <span>{idempotencyKey}</span>
                            <button 
                              type="button" 
                              onClick={regenerateIdempotencyKey}
                              style={{ background: 'none', border: 'none', color: '#6366F1', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                              title="Regenerate Key"
                            >
                              <RefreshCw size={14} />
                            </button>
                          </div>
                          <span className="text-xs" style={{ color: '#64748B', marginTop: '2px' }}>
                            Sending the same key prevents duplicate debit. Modify the key manually to simulate a new distinct payment.
                          </span>
                        </div>

                        <button type="submit" className="btn-primary" disabled={paymentLoading}>
                          {paymentLoading ? (
                            <>
                              <RefreshCw className="animate-spin" size={16} /> Processing Transaction...
                            </>
                          ) : (
                            'Execute Idempotent Payment'
                          )}
                        </button>
                      </form>
                    </div>
                  )}

                  {selectedLoan.status === 'FROZEN' && (
                    <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <AlertTriangle size={20} />
                      <div>
                        <strong>Account Frozen:</strong> Repayments are currently restricted on this account due to fraud detection flags.
                      </div>
                    </div>
                  )}

                  {selectedLoan.status === 'CLOSED' && (
                    <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <CheckCircle size={20} />
                      <div>
                        <strong>Loan Closed:</strong> This loan has been fully repaid. Thank you for borrowing with LendGrid!
                      </div>
                    </div>
                  )}

                  {/* Amortization Schedule list */}
                  <div>
                    <h4 style={{ margin: '0 0 1rem 0', fontWeight: 600 }}>Amortization Installment Ledger</h4>
                    
                    <div className="table-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                      <table>
                        <thead>
                          <tr>
                            <th>Installment</th>
                            <th>Due Date</th>
                            <th>Due Amount</th>
                            <th>Paid Amount</th>
                            <th>Payment Date</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loanSchedule.map(emi => (
                            <tr key={emi.id}>
                              <td><b>#{emi.installmentNumber}</b></td>
                              <td>{emi.dueDate}</td>
                              <td>INR {emi.dueAmount.toLocaleString()}</td>
                              <td>INR {emi.paidAmount.toLocaleString()}</td>
                              <td>{emi.paymentDate ? new Date(emi.paymentDate).toLocaleDateString() : '-'}</td>
                              <td>
                                <span className={`badge badge-${emi.status.toLowerCase()}`}>
                                  {emi.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
