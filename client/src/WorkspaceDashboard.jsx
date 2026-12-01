// 'useState' allows dashboard to remember notes and form values between renderings
import {useState} from 'react';

// Each object in the following array represents one note on the board
// Each ID identifies notes even if multiple notes share titles
const sampleNotes = [
    {
        id: 1,
        title: "Sample Note 1",
        body: "Sample body 1"
    }
];

// React component describes what appears in dashboard
// "export default" allows 'App.jsx' import it by name in that file
export default function WorkspaceDashboard(){
    // Start with first Sample Note. 'setNotes' will update board when new note is added
    const [notes, setNotes] = useState(sampleNotes);

    // Values to contain what user is currectly typing into the form
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");

    // An empty string meas no validation message to disply
    const [error, setError] = useState("");

    // Passing null means form is creating new note, an Id means an existing one is being edited
    const [editingId, setEditingId] = useState(null);

    // Clear draft and return form to Add mode
    function resetForm(){
        setTitle("");
        setBody("");
        setError("");
        setEditingId(null);
    }

    // Load selected note into existing feilds
    function handleEditNote(note){
        setEditingId(note.id);
        setTitle(note.title);
        setBody(note.body);
        setError("");
    }

    function handleSaveNote(event){
        // Prevents a full page reload, resseting board to sample note
        event.preventDefault();

        // Title made entirely of spaces becomes empty for title validation
        const cleanTitle = title.trim();
        const cleanBody = body.trim();

        if(cleanTitle === ""){
            setError("Please enter a title for your note.");
            return;
        }

        if(editingId === null){
            // New notes get new ID and is appended to board
            const newNote ={
                id: crypto.randomUUID(),
                title: cleanTitle,
                body: cleanBody
            };
            setNotes((currentNotes)=> [...currentNotes, newNote])
        }else{
            // Replace title and body of note with machting ID and editingId
            setNotes((currentNotes)=> currentNotes.map((note)=> {
                if(note.id === editingId){
                    return {...note, 
                            title: cleanTitle, 
                            body: cleanBody}
                }
                return note;
            }))
        }

        // Clear form and errors with successful submission
       resetForm();
    }

    function handleDeleteNote(id){
        // Keep every note except one whos delete button was clicked
        setNotes((currentNotes)=> currentNotes.filter((note)=> note.id !== id));

        // Clear draft if note was open in editor
        if(editingId === id){
            resetForm();
        }
    }

    // Return page layout using JSX
    return(
        <main>
            <h1>SecureVault</h1>

            {/* Runs 'handleAddNote' */}
            <form onSubmit={handleSaveNote}>
                <h2>{editingId === null ? "Add a note" : "Edit note"}</h2>

                {/* htmlFor connects label to input with matching id.
                    onChange updates title in React state as user types*/}
                <div>
                    <label htmlFor="note-title">Title</label>
                    <input 
                        id="note-title"
                        value={title}
                        onChange={(event)=> setTitle(event.target.value)}
                    />
                </div>

                {/* Textarea for user to write note body */}
                <div>
                    <label htmlFor="note-body">Body</label>
                    <textarea 
                        id="note-body"
                        value={body}
                        onChange={(event)=> setBody(event.target.value)}
                    />
                </div>

                {/* Show error message when valudation produces one */}
                {error && <p role="alert">{error}</p>}
                <button type="submit">{editingId === null ? "Add note" : "Save changes"}</button>

                {/* Cancel button */
                
                    editingId !== null && (<button type="button" onClick={resetForm}>Cancel</button>)
                }


            </form>

            <h2>Shared Notes</h2>
            {/* Notfiy user of last note deletion */
            
                notes.length === 0 && <p>No notes yet</p>
            }

            {/* 
                This 'map()' creates one article for each note. Here 'note' is the current item.
                Key helps React track which article belongs to which note
            */}
            {notes.map((note)=>(
                <article key={note.id}>
                    <h3>{note.title}</h3>
                    <p>{note.body}</p>

                    {/* Edit needs whole note to fill in both form fields */}
                    <button type="button" onClick={()=> handleEditNote(note)}>Edit</button>

                    {/* Delete only needs ID to identify correct note to remove*/}
                    <button type="button" onClick={()=> handleDeleteNote(note.id)}>Delete</button>
                </article>
            ))}
        </main>
    );
}