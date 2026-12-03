const express = require("express");
const db = require(".../config/firebase");
const {requireAuth} = require(".../middleware/auth");
const router = express.Router();

// Requires a signed in user for every route in this file
router.use(requireAuth);

// GET /api/notes - Load shared notes for the dashboard
router.get("/", async(req, res)=>{
    try{
        const snapshot = await db.ref("notes").once("value");
        const notes = [];

        snapshot.forEach((child)=>{
            const {title, body} = child.val();

            notes.push({
                id: child.key,
                title: title,
                body: body
            });
        });
        res.json(notes);
    }catch(err){
        console.error("Failed to load notes: ", err.message);
        res.status(500).json({error: "Could not load notes"});
    }
});

// POST /api/notes - Create a shared note for dashboard
router.post("/", async(req, res)=>{
    // Use empty object if request has no body so validation can still run
    const {title, body} = req.body ?? {};

    // Reject missing titles and empty titles
    if(typeof title !== "string" || title.trim() === ""){
        return res.status(400).json({error: "Please enter a title for your note."});
    }

    // Dashboard allows empty body, but value must still be a string
    if(typeof body !== "string"){
        return res.status(400).json({error: "The note body must be text."});
    }

    // Remove extra spaces from beginning and end of fields
    const note ={
        title: title.trim(),
        body: body.trim()
    };

    try{
        // Generate unique Firebase keuy so notes can share same titles
        const noteRef = db.ref("notes").push();

        // Wait for Firebase to save note before reporting success
        await noteRef.set(note);

        // Return the new ID so dashboard can edit or delete note later
        return res.status(201).json({id: noteRef.key, ...note});
    }catch(err){
        // Log technical details on server and send a short error to dashboard
        console.error("Failed to save note:", err.message);
        return res.status(500).json({error: "Could not save note."});
    }
});

module.exports = router;