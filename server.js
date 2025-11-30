// server.js
const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');
const db = require('./db'); // Your MySQL connection

const app = express();
const PORT = 3000;

// --------------------- Middleware ---------------------

// Parse POST request bodies
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static files (CSS, JS, images) from /public via /static path
app.use(express.static(path.join(__dirname, 'public')));

// Session setup
app.use(session({
    secret: 'secret-key',
    resave: false,
    saveUninitialized: true
}));

// --------------------- Routes ---------------------

// Login page (accessible via /, /login, or /Login)
app.get(['/', '/login', '/Login'], (req, res) => {
    if (req.session.user) return res.redirect('/dashboard');
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Signup page (accessible via /signup or /Signup)
app.get(['/signup', '/Signup'], (req, res) => {
    if (req.session.user) return res.redirect('/dashboard');
    res.sendFile(path.join(__dirname, 'public', 'signup.html'));
});

// Dashboard page (only for logged-in users)
app.get(['/dashboard', '/Dashboard'], (req, res) => {
    if (req.session.user) {
        res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
    } else {
        res.redirect('/login');
    }
});

// API to get the username for dashboard display
app.get('/get-username', (req, res) => {
    if (req.session.user) {
        res.json({ username: req.session.user });
    } else {
        res.json({ username: null });
    }
});

// --------------------- POST Routes ---------------------

// Signup logic
app.post('/signup', async (req, res) => {
    const { username, password, confirmPassword } = req.body;

    if (!username || !password || !confirmPassword)
        return res.send('All fields are required!');
    if (password !== confirmPassword)
        return res.send('Passwords do not match!');

    db.query('SELECT * FROM users WHERE username=?', [username], async (err, results) => {
        if (err) return res.send('Database error!');
        if (results.length > 0) return res.send('Username already taken!');

        const hashedPassword = await bcrypt.hash(password, 10);
        db.query(
            'INSERT INTO users (username, password) VALUES (?, ?)',
            [username, hashedPassword],
            (err) => {
                if (err) return res.send('Database error!');
                res.redirect('/login');
            }
        );
    });
});

// Login logic
app.post('/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password)
        return res.send('All fields are required!');

    db.query('SELECT * FROM users WHERE username=?', [username], async (err, results) => {
        if (err) return res.send('Database error!');
        if (results.length === 0)
            return res.send('Invalid username or password!');

        const user = results[0];
        const match = await bcrypt.compare(password, user.password);

        if (match) {
            req.session.user = user.username;
            res.redirect('/dashboard');
        } else {
            res.send('Invalid username or password!');
        }
    });
});

// Logout logic
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) console.error(err);
        res.redirect('/login');
    });
});

// --------------------- Start Server ---------------------
app.listen(PORT, () => {
    console.log(`✅ Server running at http://localhost:${PORT}`);
});
