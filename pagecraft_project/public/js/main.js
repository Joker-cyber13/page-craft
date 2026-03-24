const API_URL = '/api';

// State
let currentTab = 'login';
let token = localStorage.getItem('token') || null;
let user = null;
let isSidebarOpen = false;

// DOM Elements
const authView = document.getElementById('authView');
const dashboardView = document.getElementById('dashboardView');
const loader = document.getElementById('loader');
const alertBox = document.getElementById('alertBox');
const authForm = document.getElementById('authForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const submitAuthBtn = document.getElementById('submitAuthBtn');
const userEmailDisplay = document.getElementById('userEmailDisplay');
const premiumStatusBadge = document.getElementById('premiumStatusBadge');
const upgradeBtn = document.getElementById('upgradeBtn');
const themeToggle = document.getElementById('themeToggle');
const sidebar = document.getElementById('sidebar');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  if (token) {
    fetchUser();
  } else {
    showView('authView');
  }
});

// UI Functions
function showView(viewId) {
  authView.classList.add('hidden');
  dashboardView.classList.add('hidden');
  document.getElementById(viewId).classList.remove('hidden');
}

function switchTab(tab) {
  currentTab = tab;
  document.getElementById('loginTabBtn').classList.remove('active');
  document.getElementById('signupTabBtn').classList.remove('active');
  document.getElementById(tab + 'TabBtn').classList.add('active');
  submitAuthBtn.textContent = tab === 'login' ? 'Login' : 'Sign Up';
}

function showAlert(msg, type) {
  alertBox.textContent = msg;
  alertBox.className = `alert ${type}`;
  alertBox.classList.remove('hidden');
  setTimeout(() => {
    alertBox.classList.add('hidden');
  }, 3000);
}

function showLoader() { loader.classList.remove('hidden'); }
function hideLoader() { loader.classList.add('hidden'); }

// Theme
function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const target = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', target);
  localStorage.setItem('theme', target);
  themeToggle.textContent = target === 'dark' ? '☀️' : '🌙';
}

function toggleSidebar() {
  isSidebarOpen = !isSidebarOpen;
  if(isSidebarOpen) {
    sidebar.classList.add('open');
  } else {
    sidebar.classList.remove('open');
  }
}

function switchChapter(chapterId) {
  document.querySelectorAll('.chapter-nav li').forEach(li => li.classList.remove('active'));
  event.currentTarget.classList.add('active');
  
  document.querySelectorAll('.chapter').forEach(ch => ch.classList.remove('active'));
  document.getElementById(chapterId).classList.add('active');
  
  if(window.innerWidth <= 768) toggleSidebar();
}

// Authentication Flow
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = emailInput.value;
  const password = passwordInput.value;
  
  showLoader();
  try {
    const endpoint = currentTab === 'login' ? '/auth/login' : '/auth/signup';
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    const data = await res.json();
    
    if (res.ok) {
      token = data.token;
      localStorage.setItem('token', token);
      showAlert('Successfully signed in!', 'success');
      await fetchUser();
    } else {
      showAlert(data.msg || 'Authentication failed', 'error');
    }
  } catch (err) {
    showAlert('Network error', 'error');
  }
  hideLoader();
});

async function fetchUser() {
  showLoader();
  try {
    const res = await fetch(`${API_URL}/user/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (res.ok) {
      user = await res.json();
      setupDashboard();
      showView('dashboardView');
    } else {
      logout();
    }
  } catch (err) {
    showAlert('Error fetching user', 'error');
    logout();
  }
  hideLoader();
}

function setupDashboard() {
  userEmailDisplay.textContent = user.email;
  
  if (user.isPremium) {
    premiumStatusBadge.textContent = 'Premium';
    premiumStatusBadge.className = 'status-badge premium';
    upgradeBtn.classList.add('hidden');
    
    // Unlock chapters
    document.querySelectorAll('.chapter').forEach(ch => {
      ch.classList.add('unlocked');
    });
    
    // Hide all overlays
    document.querySelectorAll('.premium-overlay').forEach(ov => {
      ov.classList.add('hidden');
    });
    
  } else {
    premiumStatusBadge.textContent = 'Free';
    premiumStatusBadge.className = 'status-badge free';
    upgradeBtn.classList.remove('hidden');
    
    // Lock chapters
    document.querySelectorAll('.chapter').forEach(ch => {
      ch.classList.remove('unlocked');
    });
    
    // Show overlays on premium chapters
    document.querySelectorAll('.premium-overlay').forEach(ov => {
      ov.classList.remove('hidden');
    });
  }
}

function logout() {
  token = null;
  user = null;
  localStorage.removeItem('token');
  showView('authView');
  emailInput.value = '';
  passwordInput.value = '';
}

// Payment Flow
async function initiatePayment() {
  if (!user) return;
  showLoader();
  try {
    // Create order
    const orderRes = await fetch(`${API_URL}/payment/create-order`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const orderData = await orderRes.json();
    
    if (!orderRes.ok) throw new Error('Order creation failed');
    
    hideLoader();
    
    const options = {
      key: "test_dummy_key", // Will be replaced by backend verification anyway
      amount: orderData.amount,
      currency: orderData.currency,
      name: "PageCraft Premium",
      description: "Unlock all premium chapters and designs.",
      order_id: orderData.id,
      handler: async function (response) {
        showLoader();
        // Verify Payment
        const verifyRes = await fetch(`${API_URL}/payment/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id || 'mock_pay_id',
            razorpay_signature: response.razorpay_signature || 'mock_sign'
          })
        });
        
        const verifyData = await verifyRes.json();
        
        if (verifyRes.ok) {
          showAlert(verifyData.msg, 'success');
          user.isPremium = true;
          setupDashboard(); // Re-render unlocks
        } else {
          showAlert(verifyData.msg, 'error');
        }
        hideLoader();
      },
      prefill: {
        email: user.email,
      },
      theme: {
        color: "#6366f1"
      }
    };
    
    const rzp1 = new Razorpay(options);
    rzp1.on('payment.failed', function (response){
      showAlert(response.error.description, 'error');
    });
    rzp1.open();
    
  } catch (err) {
    hideLoader();
    showAlert('Error initiating payment', 'error');
  }
}
