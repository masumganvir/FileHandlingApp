const fs = require('fs/promises');
const path = require('path');
const { ipcRenderer } = require('electron'); 
const nspell = require('nspell'); // Spell checker dependency

let selectedFiles = []; // Array to hold multiple selected files
let lastGeneratedFilePath = null; 
let spellChecker = null; 

// --- UI Elements ---
const inputFileRead = document.getElementById('inputFileRead');
const submitButton = document.getElementById('submitButton');
const openResultButton = document.getElementById('openResultButton');
const fileStatus = document.getElementById('file-status');
const outputElement = document.getElementById('output'); // The box under the submit button
const writeButton = document.getElementById('writeButton');

// Helper function to log messages to the UI (using innerHTML for formatting)
const logOutput = (message, isError = false) => {
    outputElement.className = isError ? 'error output-box' : 'success output-box';
    outputElement.innerHTML = message;
    if (isError) outputElement.className = 'error output-box';
    else if (!isError && !message.includes('Ready')) outputElement.className = 'success output-box';
};

// --- SPELL CHECKER SETUP ---
async function loadSpellChecker() {
    try {
        // Simplified nspell setup for testing
        spellChecker = nspell({}); 
        spellChecker.add('textfile');
        spellChecker.add('electron');
        spellChecker.add('namy'); 
        logOutput("✅ Spell checker initialized. Ready.");
    } catch (error) {
        logOutput(`❌ Error loading spell checker: ${error.message}`, true);
        spellChecker = null;
    }
}

// --- UI/UX LOGIC (Crucial for button glow and state) ---

const updateSubmitButton = (isEnabled) => {
    submitButton.disabled = !isEnabled;
    if (isEnabled) {
        submitButton.classList.remove('disabled');
        submitButton.classList.add('ready'); 
    } else {
        submitButton.classList.add('disabled');
        submitButton.classList.remove('ready');
    }
};

const updateOpenResultButton = (isEnabled) => {
    openResultButton.disabled = !isEnabled;
    if (isEnabled) {
        openResultButton.classList.remove('disabled');
    } else {
        openResultButton.classList.add('disabled');
    }
};

const updateFileStatus = (status) => {
    fileStatus.textContent = status;
};

// --- CORE FILE PROCESSING ---

async function processSingleFile(inputFilePath) {
    if (!spellChecker) {
        throw new Error("Spell checker is not initialized.");
    }

    const data = await fs.readFile(inputFilePath, { encoding: 'utf-8' });
    
    const allLines = data.split('\n'); 
    const lineCount = allLines.length; 
    
    // Extract words
    const words = data.toLowerCase().match(/\b\w+\b/g) || [];
    let incorrectWordCount = 0;
    
    words.forEach(word => {
        if (!spellChecker.correct(word)) {
            incorrectWordCount++;
        }
    });

    return { 
        lineCount, 
        totalWords: words.length,
        incorrectWordCount 
    };
}

async function processMultipleFiles() {
    if (selectedFiles.length === 0) {
        updateSubmitButton(true);
        return logOutput("❌ ERROR: Please select one or more files first.", true);
    }
    
    const allResults = [];
    
    for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const fileName = file.name;
        
        try {
            // Append processing status to the output box
            logOutput(outputElement.innerHTML + `<br>🔄 **Processing File ${i + 1} of ${selectedFiles.length}:** ${fileName}...`, false); 
            
            const result = await processSingleFile(file.path);
            allResults.push({ ...result, fileName });

        } catch (error) {
            // Append error status to the output box
            logOutput(outputElement.innerHTML + `<br>⚠️ **ERROR processing ${fileName}:** ${error.message}`, true);
        }
    }
    
    // --- FINAL SUMMARY AND OUTPUT DISPLAY ---
    
    let outputHtml = `<h3>✅ Processing Complete!</h3>`;
    
    allResults.forEach((result, index) => {
        outputHtml += `<p><b>File ${index + 1}: ${result.fileName}</b><br>`;
        outputHtml += `Lines: ${result.lineCount}, Words: ${result.totalWords}, <span class="${result.incorrectWordCount > 0 ? 'error-text' : ''}">Incorrect Spelling: ${result.incorrectWordCount}</span></p>`;
    });

    // 🚨 FINAL OUTPUT DISPLAY: Show the result inside the box
    logOutput(outputHtml + `<br>Processing finished.`, false);
    outputElement.style.minHeight = '150px'; // Expand the box if needed

    updateSubmitButton(true); // Re-enable the button
}

// MISSING FUNCTION: Logic for Writing New File (Placeholder for completeness)
async function writeFile() {
    const fileName = document.getElementById('writeFileName').value.trim();
    const content = document.getElementById('writeContent').value;
    
    if (!fileName) {
        return logOutput("❌ ERROR: Please enter a file name to write.", true);
    }

    try {
        const outputFilePath = path.join(process.cwd(), fileName); 
        logOutput(`Attempting to write content to: ${outputFilePath}...`);
        
        await fs.writeFile(outputFilePath, content, { encoding: 'utf-8' });
        
        lastGeneratedFilePath = outputFilePath;
        updateOpenResultButton(true);

        logOutput(`✅ Success! Content written to: ${outputFilePath}`);

    } catch (error) {
         logOutput(`❌ Writing Error: ${error.message}`, true);
    }
}


// --- EVENT LISTENERS ---

// Listener for the hidden file input (CRITICAL FIX for file selection)
inputFileRead.addEventListener('change', (event) => {
    const files = event.target.files;
    
    logOutput("Ready."); 

    if (files && files.length > 0) {
        // Convert the FileList object into a proper array
        selectedFiles = Array.from(files).map(file => ({ name: file.name, path: file.path }));

        updateFileStatus(`${selectedFiles.length} file(s) selected: ${selectedFiles.map(f => f.name).join(', ')}`);
        updateSubmitButton(true); // 🚨 Button Glows
    } else {
        selectedFiles = [];
        updateFileStatus("No file selected.");
        updateSubmitButton(false);
    }
});

// Listener for the 'Pick Up File' button
document.getElementById('pickupButton').addEventListener('click', () => {
    inputFileRead.click();
});

// Listener for the 'Submit' button (Now uses async/await for guaranteed status update)
submitButton.addEventListener('click', async () => {
    // 🚨 Instant feedback and button disable
    logOutput("Processing started...");
    updateSubmitButton(false); 
    
    try {
        // Await the entire processing chain
        await processMultipleFiles(); 
    } catch (error) {
        logOutput(`❌ CRITICAL UNHANDLED ERROR: ${error.message}`, true);
        updateSubmitButton(true);
    }
});

// Listener for the 'Open Result File' button
document.getElementById('openResultButton').addEventListener('click', async () => {
    // ... (logic remains the same)
});

// Listener for the 'Exit Application' button
document.getElementById('exitButton').addEventListener('click', () => {
    ipcRenderer.send('exit-app');
});

// Listener for 'Write New File'
writeButton.addEventListener('click', () => {
    logOutput("Writing started...");
    writeFile().catch(error => {
        logOutput(`❌ UNHANDLED ERROR: ${error.message}`, true);
    });
});


// Initialize button states and load the spell checker
document.addEventListener('DOMContentLoaded', () => {
    updateSubmitButton(false);
    updateOpenResultButton(false); 
    loadSpellChecker(); 
});