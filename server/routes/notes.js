const express = require("express");
const db = require("../config/firebase");
const {requireAuth} = require("../middleware/auth");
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

// Notes created with POST use firebase push id's, 20 chars long
// IDs are checked before using it as part of database path
router.param("id", (req, res, next, id)=>{
    if(!/^[A-Za-z0-9_-]{20}$/.test(id)){
        return res.status(400).json({error: "Invalid note ID."});
    }
    next();
});

// PUT & PATCH /api/notes/:id - Replace title and body of existing note
async function updateNote(req, res) {
    const {title, body} = req.body ?? {};

    // Apply same rules as POST
    if(typeof title !== "string" || title.trim() === ""){
        return res.status(400).json({error: "Please enter a title for your note"});
    }

    if(typeof body !== "string"){
        return res.status(400).json({error: "The note body must be text"});
    }

    const changes = {title: title.trim(), body: body.trim()};

    try{
        const noteRef = db.ref("notes").child(req.params.id);

        // Prevent deleted notes from being created again
        const result = await noteRef.transaction((currentNote)=>{
            if(currentNote === null){
                return null;
            }
            return {...currentNote, ...changes};
        });

        if(!result.snapshot.exists()){
            return res.status(404).json({error: "Note not found"});
        }
        return res.json({id: req.params.id, ...changes});
    }catch(err){
        console.error("Failed to update note:", err.message);
        return res.status(500).json({error: "Could not update note"});
    }
}

router.put("/:id", updateNote);
router.patch("/:id", updateNote);

// DELETE /api/notes:id - Removes note from shared board
router.delete("/:id", async(req, res)=>{
    try{
        const noteRef = db.ref("notes").child(req.params.id);
        await noteRef.remove();

        return res.status(204).end();
    }catch(err){
        console.error("Failed to delete note:", err.message);
        return res.status(500).json({error: "Could not delete note"});
    }
});

module.exports = router;