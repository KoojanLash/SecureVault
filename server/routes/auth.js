const express = require("express");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const { z } = require("zod");
const rateLimit = require("express-rate-limit");
const db = require("../config/firebase");

const router = express.Router();
const SALT_ROUNDS = 12;

// in case the client caches the response we want to make sure that sensitive data is not cached
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

// this is to prevent brute-force attacks on the login/register endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,
    message: { error: "Too many attempts. Please try again after 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false,
});

// just some zod basic validation for the register and login endpoints I thought would make sense from zod's documentation
const registerSchema = z.object({
    username: z
        .string()
        .trim()
        .min(3, "Username must be at least 3 characters.")
        .max(20, "Username must be at most 20 characters.")
        .regex(
            /^[A-Za-z0-9_]+(?: [A-Za-z0-9_]+)*$/,
            //I got this regex from claude - https://claude.ai/share/2a5ec00e-fdf6-468c-84cf-73d49710f9d3 
            "Username can only contain letters, numbers, spaces, and underscores.",
        ),
    email: z
        .string()
        .trim()
        .toLowerCase()
        .email("Please enter a valid email address."),
    password: z
        .string()
        .min(8, "Password must be at least 8 characters.")
        .max(100, "Password is too long."),
});

const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .toLowerCase()
        .email("Please enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
});

// to fetch all users from Firebase realtime database
async function getAllUsers() {
    const snapshot = await db.ref("users").once("value");
    return snapshot.val() || {};
}

// POST /api/auth/register
router.post("/register", authLimiter, async (req, res) => {
    const payload = {
        ...req.body,
        username: req.body.username || req.body.name,
    };

    const parsed = registerSchema.safeParse(payload);
    if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    const { username, email, password } = parsed.data;

    try {
        const users = await getAllUsers();
        const existingUser = Object.values(users).find(
            (u) =>
                u.email === email ||
                u.username.toLowerCase() === username.toLowerCase(),
        );

        if (existingUser) {
            return res
                .status(409)
                .json({ error: "An account with that email or username already exists." });
        }

        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        const id = crypto.randomUUID();

        await db.ref(`users/${id}`).set({
            id,
            username,
            email,
            passwordHash,
            createdAt: new Date().toISOString(),
        });

        // we want to allow the user to be logged in immediately after registration, so we regenerate the session and set the user info in the session
        req.session.regenerate((err) => {
            if (err) {
                console.error("Session regenerate error:", err);
                return res
                    .status(500)
                    .json({ error: "Account created, but could not start session." });
            }

            req.session.userId = id;
            req.session.username = username;
            req.session.email = email;

            return res.status(201).json({
                message: "Account created successfully.",
                user: { id, username, email },
            });
        });
    } catch (err) {
        console.error("Register error:", err);
        return res.status(500).json({ error: "Server error during registration." });
    }
});

// POST /api/auth/login
router.post("/login", authLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "Invalid credentials." });
    }

    const { email, password } = parsed.data;

    try {
        const users = await getAllUsers();
        const user = Object.values(users).find((u) => u.email === email);

        if (!user) {
            return res.status(401).json({ error: "Invalid credentials." });
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ error: "Invalid credentials." });
        }

        // Regenerate session ID to prevent Session Fixation
        req.session.regenerate((err) => {
            if (err) {
                console.error("Session regenerate error:", err);
                return res.status(500).json({ error: "Could not start session." });
            }

            req.session.userId = user.id;
            req.session.username = user.username;
            req.session.email = user.email;

            return res.json({
                message: "Authenticated successfully.",
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                },
            });
        });
    } catch (err) {
        console.error("Login error:", err);
        return res.status(500).json({ error: "Server error during login." });
    }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error("Logout error:", err);
            return res.status(500).json({ error: "Unable to terminate session." });
        }

        res.clearCookie("securevault.sid");
        return res.json({ message: "Logged out successfully." });
    });
});

// GET /api/auth/me
router.get("/me", (req, res) => {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ error: "Not authenticated." });
    }

    return res.json({
        user: {
            id: req.session.userId,
            username: req.session.username,
            email: req.session.email,
        },
    });
});

module.exports = router;
