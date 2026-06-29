const API_URL = 'http://localhost:3000/api';
let localContacts = [];

// Helper Function: Check logged-in user context
function getActiveUser() {
    const userSession = localStorage.getItem('currentUser');
    return userSession ? JSON.parse(userSession) : null;
}

// Helper Function: 10-digit number validation check
function isValid10DigitNumber(num) {
    const cleanNum = num.replace(/\D/g, '');
    return cleanNum.length === 10;
}

// Password Field View Toggle Feature
function togglePasswordVisibility(fieldId) {
    const passwordField = document.getElementById(fieldId);
    if (passwordField.type === "password") {
        passwordField.type = "text";
    } else {
        passwordField.type = "password";
    }
}

// ==========================================
// 1. AUTHENTICATION & FORGOT PASSWORD FLOW
// ==========================================
async function handleRegister() {
    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value;
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;

    if (!name || !email || !username || !password) {
        Swal.fire('Error', 'All fields are required!', 'warning');
        return;
    }

    const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, username, password })
    });
    const data = await response.json();

    if (data.success) {
        Swal.fire('Success', data.message, 'success').then(() => {
            window.location.href = 'index.html';
        });
    } else {
        Swal.fire('Error', data.message, 'error');
    }
}

async function handleLogin() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const data = await response.json();

    if (data.success) {
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        Swal.fire('Success', data.message, 'success').then(() => {
            window.location.href = 'dashboard.html';
        });
    } else {
        Swal.fire('Error', data.message, 'error');
    }
}

function handleLogout() {
    localStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

// Forgot Password Dialog Flow
async function openForgotPasswordModal() {
    const { value: formValues } = await Swal.fire({
        title: 'Reset Password',
        html:
          '<input id="forgot-user" class="swal2-input" placeholder="Enter Username">' +
          '<input id="forgot-email" class="swal2-input" placeholder="Enter Registered Email">' +
          '<input id="forgot-pass" type="password" class="swal2-input" placeholder="Enter New Password">',
        focusConfirm: false,
        showCancelButton: true,
        preConfirm: () => [
          document.getElementById('forgot-user').value,
          document.getElementById('forgot-email').value,
          document.getElementById('forgot-pass').value
        ]
    });

    if (formValues && formValues[0] && formValues[1] && formValues[2]) {
        const response = await fetch(`${API_URL}/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: formValues[0], email: formValues[1], newPassword: formValues[2] })
        });
        const data = await response.json();

        if (data.success) {
            Swal.fire('Success!', 'Your password has been reset successfully.', 'success');
        } else {
            Swal.fire('Verification Failed', data.message, 'error');
        }
    }
}

// ==========================================
// 2. DASHBOARD LOADER & CRUD (USER ISOLATED)
// ==========================================
async function loadDashboardData() {
    const user = getActiveUser();
    if (!user) {
        window.location.href = 'index.html';
        return;
    }
    
    document.getElementById('profileName').innerText = `👤 ${user.name} (@${user.username})`;
    document.getElementById('profileEmail').innerText = user.email;

    // Send active user context as a query parameter
    const response = await fetch(`${API_URL}/data?username=${user.username}`);
    const data = await response.json();
    
    localContacts = data.contacts; 
    renderContacts(localContacts);
    renderHistory(data.callHistory);
}

function renderContacts(contacts) {
    const tbody = document.getElementById('contactTableBody');
    tbody.innerHTML = '';
    contacts.forEach(c => {
        tbody.innerHTML += `
            <tr>
                <td>${c.name}</td>
                <td>${c.phone}</td>
                <td class="action-btns">
                    <button class="edit-btn" onclick="openEditContactModal(${c.id}, '${c.name}', '${c.phone}')">Edit</button>
                    <button class="del-btn" onclick="deleteContact(${c.id})">Delete</button>
                    <button style="background:#28a745; color:white; border:none; border-radius:3px; cursor:pointer;" onclick="executeDirectCall('${c.phone}')">📞</button>
                </td>
            </tr>`;
    });
}

function renderHistory(history) {
    const tbody = document.getElementById('historyTableBody');
    tbody.innerHTML = '';
    history.forEach(h => {
        tbody.innerHTML += `<tr><td>${h.name}</td><td>${h.phone}</td><td>${h.timestamp}</td></tr>`;
    });
}

function filterContacts() {
    const query = document.getElementById('searchBar').value.toLowerCase();
    const filtered = localContacts.filter(c => 
        c.name.toLowerCase().includes(query) || c.phone.includes(query)
    );
    renderContacts(filtered);
}

async function openAddContactModal() {
    const user = getActiveUser();
    const { value: formValues } = await Swal.fire({
        title: 'Add New Contact',
        html:
          '<input id="swal-input1" class="swal2-input" placeholder="Name">' +
          '<input id="swal-input2" class="swal2-input" placeholder="Phone Number" maxlength="10">',
        focusConfirm: false,
        preConfirm: () => [
          document.getElementById('swal-input1').value,
          document.getElementById('swal-input2').value
        ]
    });

    if (formValues && formValues[0] && formValues[1]) {
        if (!isValid10DigitNumber(formValues[1])) {
            Swal.fire('Error', 'Failed to save! Phone number must be exactly 10 digits long.', 'error');
            return;
        }

        await fetch(`${API_URL}/contacts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: formValues[0], phone: formValues[1], username: user.username })
        });
        loadDashboardData();
    }
}

async function openEditContactModal(id, currentName, currentPhone) {
    const { value: formValues } = await Swal.fire({
        title: 'Edit Contact',
        html:
          `<input id="swal-input1" class="swal2-input" value="${currentName}" placeholder="Name">` +
          `<input id="swal-input2" class="swal2-input" value="${currentPhone}" placeholder="Phone Number" maxlength="10">`,
        focusConfirm: false,
        preConfirm: () => [
          document.getElementById('swal-input1').value,
          document.getElementById('swal-input2').value
        ]
    });

    if (formValues && formValues[0] && formValues[1]) {
        if (!isValid10DigitNumber(formValues[1])) {
            Swal.fire('Error', 'Failed to update! Phone number must be exactly 10 digits long.', 'error');
            return;
        }

        await fetch(`${API_URL}/contacts/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: formValues[0], phone: formValues[1] })
        });
        loadDashboardData();
    }
}

async function deleteContact(id) {
    const result = await Swal.fire({
        title: 'Are you sure?',
        text: "You won't be able to revert this!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Yes, delete it!'
    });

    if (result.isConfirmed) {
        await fetch(`${API_URL}/contacts/${id}`, { method: 'DELETE' });
        loadDashboardData();
        Swal.fire('Deleted!', 'Contact has been deleted.', 'success');
    }
}

// ==========================================
// 3. DIALER & DYNAMIC CALL OPERATIONS
// ==========================================
function pressKey(key) {
    const display = document.getElementById('dialerDisplay');
    if (display.value.length < 10) {
        display.value += key;
    }
}

function clearDialer() {
    document.getElementById('dialerDisplay').value = '';
}

function dialFromContact(phone) {
    document.getElementById('dialerDisplay').value = phone;
}

// Triggered by the manual dialer block "Call" button
async function makeCall() {
    const phone = document.getElementById('dialerDisplay').value;
    if (!isValid10DigitNumber(phone)) {
        Swal.fire('Invalid Action', 'Please enter a valid, complete 10-digit number to place a call.', 'error');
        return;
    }
    await executeDirectCall(phone);
}

// Handles direct call simulation and posts logs under the user's account
async function executeDirectCall(phone) {
    const user = getActiveUser();
    
    Swal.fire({
        title: `Calling ${phone}...`,
        text: 'Connecting simulated network call',
        icon: 'info',
        timer: 2000,
        showConfirmButton: false,
        willClose: async () => {
            await fetch(`${API_URL}/calls`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, username: user.username })
            });
            
            Swal.fire('Call Ended', 'Call successfully registered in logs!', 'success');
            clearDialer();
            loadDashboardData(); 
        }
    });
}