const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(bodyParser.json());
// Serve frontend files statically from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

const USERS_FILE = './users.json';
const DATA_FILE = './contacts.json';

// Helper functions to read/write JSON data
const readData = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeData = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));

// ==========================================
// 1. AUTHENTICATION & PROFILE API
// ==========================================

// POST: User Registration (NEW)
app.post('/api/register', (req, res) => {
    const { name, email, username, password } = req.body;
    const users = readData(USERS_FILE);

    // Check if username already exists
    const userExists = users.some(u => u.username === username);
    if (userExists) {
        return res.status(400).json({ success: false, message: "Username already taken." });
    }

    // Save new user with profile fields
    const newUser = { name, email, username, password };
    users.push(newUser);
    writeData(USERS_FILE, users);

    res.status(201).json({ success: true, message: "Registration successful! You can now log in." });
});

// POST: User Login (UPDATED to send back profile data)
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const users = readData(USERS_FILE);
    
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
        // Send back user details (excluding password for security)
        res.status(200).json({ 
            success: true, 
            message: "Login successful!",
            user: { name: user.name, email: user.email, username: user.username }
        });
    } else {
        res.status(401).json({ success: false, message: "Invalid username or password." });
    }
});
// ==========================================
// 2. CONTACTS CRUD API (Isolated by User)
// ==========================================

// GET data filtered for the logged-in user
app.get('/api/data', (req, res) => {
    const username = req.query.username; // Get username from query param
    const data = readData(DATA_FILE);
    
    if (!username) {
        return res.status(400).json({ error: "Username parameter is required" });
    }

    // Filter contacts and history belonging ONLY to this user
    const userContacts = data.contacts.filter(c => c.createdBy === username);
    const userHistory = data.callHistory.filter(h => h.calledBy === username);

    res.json({ contacts: userContacts, callHistory: userHistory });
});

// POST a new contact linked to a user
app.post('/api/contacts', (req, res) => {
    const { name, phone, username } = req.body;
    const data = readData(DATA_FILE);
    
    const newContact = { 
        id: Date.now(), 
        name, 
        phone, 
        createdBy: username // Link to owner
    };
    
    data.contacts.push(newContact);
    writeData(DATA_FILE, data);
    res.status(201).json({ success: true, contact: newContact });
});

// PUT (UPDATE) an existing contact
app.put('/api/contacts/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const { name, phone } = req.body;
    const data = readData(DATA_FILE);
    
    let contact = data.contacts.find(c => c.id === id);
    if (contact) {
        contact.name = name;
        contact.phone = phone;
        writeData(DATA_FILE, data);
        res.json({ success: true, message: "Contact updated successfully!" });
    } else {
        res.status(404).json({ success: false, message: "Contact not found." });
    }
});

// DELETE a contact
app.delete('/api/contacts/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const data = readData(DATA_FILE);
    
    data.contacts = data.contacts.filter(c => c.id !== id);
    writeData(DATA_FILE, data);
    res.json({ success: true, message: "Contact deleted successfully!" });
});

// ==========================================
// 3. CALL LOGS API (Isolated by User)
// ==========================================
app.post('/api/calls', (req, res) => {
    const { phone, username } = req.body;
    const data = readData(DATA_FILE);
    
    // Find matching contact ONLY within this specific user's directory
    const contact = data.contacts.find(c => c.phone === phone && c.createdBy === username);
    const callerName = contact ? contact.name : "Unknown Number";
    
    const newLog = {
        id: Date.now(),
        name: callerName,
        phone,
        timestamp: new Date().toLocaleString(),
        calledBy: username // Link log to the active user session
    };
    
    data.callHistory.unshift(newLog);
    writeData(DATA_FILE, data);
    res.status(201).json({ success: true, log: newLog });
});

// ==========================================
// 4. FORGOT PASSWORD API (NEW)
// ==========================================
app.post('/api/forgot-password', (req, res) => {
    const { username, email, newPassword } = req.body;
    const users = readData(USERS_FILE);

    const userIndex = users.findIndex(u => u.username === username && u.email === email);

    if (userIndex !== -1) {
        users[userIndex].password = newPassword; // Update the password
        writeData(USERS_FILE, users);
        res.json({ success: true, message: "Password updated successfully!" });
    } else {
        res.status(400).json({ success: false, message: "Verification failed. Username and Email do not match." });
    }
});
// Start server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});