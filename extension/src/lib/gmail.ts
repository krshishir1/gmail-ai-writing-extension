/**
 * Utilities for interacting with the Gmail DOM and editor.
 */

/**
 * Inserts text/html into the currently active Gmail editor.
 * Gmail uses a contenteditable div for its editor.
 */
export const insertIntoGmail = (content: string) => {
    // Gmail's specific classes for the compose body
    const SELECTOR = 'div[role="textbox"][contenteditable="true"].editable';
    
    let editor = document.activeElement as HTMLElement;
    
    // Check if current active element is a Gmail editor
    const isGmailEditor = (el: Element | null) => 
        el?.getAttribute('role') === 'textbox' && 
        el?.getAttribute('contenteditable') === 'true';

    if (!isGmailEditor(editor)) {
        // Fallback: Find the most recently active or visible editor
        // In Gmail, the current compose window usually has these specific classes
        const editors = document.querySelectorAll(SELECTOR);
        // We pick the last one in the DOM as it's typically the most recently opened/focused
        editor = editors[editors.length - 1] as HTMLElement;
    }

    if (!editor) {
        console.error("Activate Fellow: Could not find Gmail editor.");
        return;
    }

    // Focus the editor to ensure execCommand works on it
    editor.focus();

    // Prepare the content
    const formattedContent = content.replace(/\n/g, '<br>');

    try {
        // Try to insert at cursor first
        const success = document.execCommand('insertHTML', false, formattedContent);
        
        // If execCommand failed or didn't insert (rare), fallback to appending
        if (!success) {
            editor.innerHTML += `<br>${formattedContent}`;
        }
    } catch (e) {
        // Ultimate fallback
        editor.innerHTML += `<br>${formattedContent}`;
    }
    
    // Trigger input events so Gmail's internal state (and auto-save) updates
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
};
