import "./index.css";
import "../index.css";
import React, { useState, useEffect, useCallback } from "react";
import ReactDOM from "react-dom/client";
import DraftAssistant from "../components/DraftAssistant";
import { AIBubbleMenu } from "../components/AIBubbleMenu";
import { insertIntoGmail } from "../lib/gmail";
import { EmailThreadDetector } from "../lib/emailDetector";

/**
 * Content Controller
 * Manages global UI elements like the AI Bubble Menu.
 */
const ContentController = () => {
    const [selection, setSelection] = useState<{ text: string, rect: DOMRect } | null>(null);
    const savedRange = React.useRef<Range | null>(null);

    // Inject global styles for the highlight effect (since it lives in the main DOM)
    useEffect(() => {
        const styleId = 'af-global-styles';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .af-loading-highlight {
                    background: linear-gradient(90deg, #ccfbf1 0%, #99f6e4 50%, #ccfbf1 100%);
                    background-size: 200% 100%;
                    animation: af-shimmer 1.5s infinite !important;
                    border-radius: 2px;
                    transition: all 0.3s ease;
                }
                @keyframes af-shimmer {
                    0% { background-position: 200% 0; }
                    100% { background-position: -200% 0; }
                }
            `;
            document.head.appendChild(style);
        }
    }, []);

    const handleSelection = useCallback(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) {
            setSelection(null);
            savedRange.current = null;
            return;
        }

        const range = sel.getRangeAt(0);
        const text = sel.toString().trim();
        const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;

        // Check if the common ancestor or its parent is the editor
        const ancestor = range.commonAncestorContainer;
        const ancestorElement = ancestor.nodeType === Node.ELEMENT_NODE 
            ? (ancestor as Element) 
            : ancestor.parentElement;
            
        const editor = ancestorElement?.closest('div[role="textbox"][contenteditable="true"]');
        
        // Only show if it's at least 3 words and inside the editor
        if (wordCount >= 3 && editor) {
            const rect = range.getBoundingClientRect();
            savedRange.current = range.cloneRange(); // Save a copy of the range
            setSelection({ text, rect });
        } else {
            setSelection(null);
            savedRange.current = null;
        }
    }, []);

    useEffect(() => {
        const isEventFromUI = (e: Event) => {
            const globalHost = document.getElementById('activate-fellow-global-host');
            return globalHost && e.composedPath().includes(globalHost);
        };

        const handleMouseUp = (e: Event) => {
            if (isEventFromUI(e)) return;
            handleSelection();
        };

        const handleKeyUp = (e: Event) => {
            if (isEventFromUI(e)) return;
            handleSelection();
        };
        
        const handleInput = (e: Event) => {
            if (isEventFromUI(e)) return;
            if (selection) {
                setSelection(null);
                savedRange.current = null;
            }
        };

        document.addEventListener("mouseup", handleMouseUp);
        document.addEventListener("keyup", handleKeyUp);
        document.addEventListener("input", handleInput);

        return () => {
            document.removeEventListener("mouseup", handleMouseUp);
            document.removeEventListener("keyup", handleKeyUp);
            document.removeEventListener("input", handleInput);
        };
    }, [handleSelection, selection]);

    const handleAction = async (action: any, prompt?: string) => {
        if (!selection || !savedRange.current) return;

        // 1. Highlight the selected text with a shimmer effect
        const range = savedRange.current;
        const span = document.createElement('span');
        span.className = 'af-loading-highlight';
        let highlightApplied = false;
        
        try {
            range.surroundContents(span);
            highlightApplied = true;
        } catch (e) {
            // Cross-node selection: extract and re-wrap
            try {
                const fragment = range.extractContents();
                span.appendChild(fragment);
                range.insertNode(span);
                highlightApplied = true;
            } catch (e2) {
                console.warn("[Activate Fellow] Could not highlight selection, proceeding without visual feedback.");
            }
        }

        // 2. Call the backend
        return new Promise<void>((resolve, reject) => {
            chrome.runtime.sendMessage(
                {
                    type: "CALL_BACKEND",
                    payload: {
                        endpoint: `/${action}`,
                        body: {
                            text: selection.text,
                            instructions: prompt
                        }
                    }
                },
                (response) => {
                    if (response?.success && response.data.result) {
                        // 3. Replace the highlighted text with AI result
                        if (highlightApplied && document.body.contains(span)) {
                            span.outerHTML = response.data.result;
                        } else {
                            insertIntoGmail(response.data.result);
                        }
                        savedRange.current = null;
                        resolve();
                    } else {
                        // 4. Undo highlight on failure — restore original text
                        if (highlightApplied && document.body.contains(span)) {
                            const parent = span.parentNode;
                            while (span.firstChild) parent?.insertBefore(span.firstChild, span);
                            parent?.removeChild(span);
                        }
                        reject(new Error(response?.error || "Failed to edit text"));
                    }
                }
            );
        });
    };

    return (
        <AIBubbleMenu 
            selection={selection} 
            onAction={handleAction} 
            onClose={() => setSelection(null)} 
        />
    );
};

// Mount Global Controller (with Shadow DOM protection)
const globalHost = document.createElement('div');
globalHost.id = 'activate-fellow-global-host';
document.body.appendChild(globalHost);

const globalShadowRoot = globalHost.attachShadow({ mode: 'open' });

// Inject styles into the global shadow root
const globalStyleLink = document.createElement('link');
globalStyleLink.rel = 'stylesheet';
globalStyleLink.href = chrome.runtime.getURL('assets/style.css');
globalShadowRoot.appendChild(globalStyleLink);

const globalReactContainer = document.createElement('div');
globalReactContainer.id = 'activate-fellow-root'; // Satisfies tailwind.config.js
globalShadowRoot.appendChild(globalReactContainer);

ReactDOM.createRoot(globalReactContainer).render(<ContentController />);

/**
 * Gmail Detector
 * Detects the compose window and prepares for UI injection.
 */
class GmailDetector {
    private observer: MutationObserver | null = null;

    constructor() {
        console.log("Activate Fellow: Gmail Detector Initialized");
        this.initObserver();
    }

    private initObserver() {
        this.observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.addedNodes.length) {
                    this.checkForComposeWindow();
                }
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        this.checkForComposeWindow();
    }

    private checkForComposeWindow() {
        const moreOptionsButtons = document.querySelectorAll('div[aria-label="More options"], div[data-tooltip="More options"]');
        
        moreOptionsButtons.forEach((btn) => {
            if (!btn.parentElement?.querySelector('.activate-fellow-shadow-host')) {
                this.injectDraftAssistant(btn as HTMLElement);
            }
        });
    }

    private injectDraftAssistant(moreOptionsButton: HTMLElement) {
        const toolbar = moreOptionsButton.closest('.btC') as HTMLElement;
        if (!toolbar) return;

        if (getComputedStyle(toolbar).position === 'static') {
            toolbar.style.position = 'relative';
        }

        const shadowHost = document.createElement('div');
        shadowHost.className = 'activate-fellow-shadow-host';
        shadowHost.style.display = 'contents'; 
        
        const shadowRoot = shadowHost.attachShadow({ mode: 'open' });

        const styleLink = document.createElement('link');
        styleLink.rel = 'stylesheet';
        styleLink.href = chrome.runtime.getURL('assets/style.css');
        shadowRoot.appendChild(styleLink);

        const reactContainer = document.createElement('div');
        reactContainer.id = 'activate-fellow-root';
        reactContainer.style.display = 'contents'; 
        shadowRoot.appendChild(reactContainer);

        moreOptionsButton.insertAdjacentElement('afterend', shadowHost);
        const root = ReactDOM.createRoot(reactContainer);
        root.render(<DraftAssistant />);
    }
}

new GmailDetector();
new EmailThreadDetector();
