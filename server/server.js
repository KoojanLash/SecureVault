require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(helmet());

// Allow Netlify frontend to send/receive cookies
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));

app.use(express.json());

// Server-side sessions
app.use(session({
    name: 'securevault.sid',
    secret: process.env.SESSION_SECRET || 'dev-secret-change-in-prod',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? 'none' : 'lax',
        maxAge: 60 * 60 * 1000 // 1 hour
    }
}));

// Quick health-check route to verify the server is running
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

// HTTP caching headers (Express generates ETags automatically for JSON responses)
app.use('/api/auth', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

app.use('/api/notes', (req, res, next) => {
    if (req.method === 'GET') {
        // private and restricted only to the user's browser
        // forces ETag revalidation
        res.set('Cache-Control', 'private, no-cache');
    } else {
        res.set('Cache-Control', 'no-store');
    }
    next();
});
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

const notesRoutes = require('./routes/notes');
app.use('/api/notes', notesRoutes);

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});