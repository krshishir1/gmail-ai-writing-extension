/**
 * Reply Assistant
 * 
 * Manages the full lifecycle of AI reply suggestions:
 *   1. Calls backend for suggestions
 *   2. Injects Gmail-style suggestion chips into the thread view
 *   3. Handles chip clicks: triggers Gmail reply + inserts content
 */

import { EmailMessage } from "./emailDetector";

interface ReplySuggestion {
    title: string;
    reply: string;
}

export class ReplyAssistant {
    private currentChipContainer: HTMLElement | null = null;
    private currentThreadHash: string = "";

    /**
     * Generate and display reply suggestions for a personal email thread.
     */
    async showSuggestions(messages: EmailMessage[], threadHash: string) {
        // Don't regenerate for the same thread
        if (this.currentThreadHash === threadHash && this.currentChipContainer) {
            return;
        }
        this.currentThreadHash = threadHash;
        this.cleanup();

        if (messages.length === 0) return;

        const latestMessage = messages[messages.length - 1];
        const threadContext = messages
            .map(m => `From: ${m.sender_name} <${m.sender_email}>\n${m.body}`)
            .join("\n---\n");
        const latestEmail = `From: ${latestMessage.sender_name} <${latestMessage.sender_email}>\nSubject: ${latestMessage.subject}\n\n${latestMessage.body}`;

        console.log("[Activate Fellow] 💬 Requesting reply suggestions...");

        // Show loading chips first
        this.injectLoadingChips();

        try {
            const suggestions = await this.fetchSuggestions(threadContext, latestEmail);
            console.log("[Activate Fellow] ✅ Got reply suggestions:", suggestions.map(s => s.title));
            this.injectSuggestionChips(suggestions);
        } catch (error) {
            console.error("[Activate Fellow] ❌ Failed to get reply suggestions:", error);
            this.cleanup();
        }
    }

    /**
     * Call the backend for reply suggestions via the background script.
     */
    private fetchSuggestions(threadContext: string, latestEmail: string): Promise<ReplySuggestion[]> {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(
                {
                    type: "CALL_BACKEND",
                    payload: {
                        endpoint: "/reply-suggestions",
                        body: { threadContext, latestEmail }
                    }
                },
                (response) => {
                    if (response?.success && response.data?.suggestions) {
                        resolve(response.data.suggestions);
                    } else {
                        reject(new Error(response?.error || "Failed to get suggestions"));
                    }
                }
            );
        });
    }

    /**
     * Find the injection point in Gmail's thread view.
     * We look for the Reply/Forward area at the bottom of the thread.
     */
    private findInjectionPoint(): HTMLElement | null {
        // Gmail's bottom reply/forward bar
        const replyArea = document.querySelector('[role="main"] .amn');
        if (replyArea?.parentElement) {
            return replyArea.parentElement as HTMLElement;
        }

        // Fallback: the last message container
        const mainContent = document.querySelector('[role="main"]');
        if (mainContent) {
            return mainContent as HTMLElement;
        }

        return null;
    }

    /**
     * Inject loading placeholder chips while waiting for AI.
     */
    private injectLoadingChips() {
        this.cleanup();

        const injectionPoint = this.findInjectionPoint();
        if (!injectionPoint) return;

        const container = document.createElement("div");
        container.className = "af-reply-suggestions";
        container.style.cssText = `
            display: flex;
            gap: 8px;
            padding: 12px 16px;
            flex-wrap: wrap;
            align-items: center;
        `;

        // Loading skeleton chips
        for (let i = 0; i < 3; i++) {
            const chip = document.createElement("div");
            chip.style.cssText = `
                height: 36px;
                width: ${100 + Math.random() * 80}px;
                border-radius: 18px;
                background: linear-gradient(90deg, #f1f5f9 0%, #e2e8f0 50%, #f1f5f9 100%);
                background-size: 200% 100%;
                animation: af-chip-shimmer 1.5s infinite;
            `;
            container.appendChild(chip);
        }

        // Inject the shimmer animation
        this.injectChipStyles();

        injectionPoint.insertAdjacentElement("beforebegin", container);
        this.currentChipContainer = container;
    }

    /**
     * Replace loading chips with real suggestion chips.
     */
    private injectSuggestionChips(suggestions: ReplySuggestion[]) {
        this.cleanup();

        const injectionPoint = this.findInjectionPoint();
        if (!injectionPoint) return;

        const container = document.createElement("div");
        container.className = "af-reply-suggestions";
        container.style.cssText = `
            display: flex;
            gap: 8px;
            padding: 12px 16px;
            flex-wrap: wrap;
            align-items: center;
        `;

        suggestions.forEach((suggestion) => {
            const chip = document.createElement("button");
            chip.textContent = suggestion.title;
            chip.title = "Click to reply with this suggestion";
            chip.style.cssText = `
                display: inline-flex;
                align-items: center;
                padding: 8px 16px;
                border: 1px solid #dadce0;
                border-radius: 18px;
                background: #fff;
                color: #1a73e8;
                font-family: 'Google Sans', Roboto, sans-serif;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.2s, box-shadow 0.2s;
                line-height: 1.25;
                white-space: nowrap;
            `;

            chip.addEventListener("mouseenter", () => {
                chip.style.background = "#f8f9fa";
                chip.style.boxShadow = "0 1px 3px rgba(0,0,0,0.1)";
            });
            chip.addEventListener("mouseleave", () => {
                chip.style.background = "#fff";
                chip.style.boxShadow = "none";
            });

            chip.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.handleChipClick(suggestion.reply);
            });

            container.appendChild(chip);
        });

        this.injectChipStyles();
        injectionPoint.insertAdjacentElement("beforebegin", container);
        this.currentChipContainer = container;
    }

    /**
     * Handle chip click: trigger Gmail reply and insert content.
     */
    private handleChipClick(replyContent: string) {
        console.log("[Activate Fellow] 📝 Chip clicked, triggering reply...");

        // 1. Click Gmail's "Reply" button
        const replyButton = document.querySelector('[role="main"] span.ams.bkH') as HTMLElement;
        if (replyButton) {
            replyButton.click();
        }

        // 2. Wait for the compose editor to appear, then insert content
        const waitForEditor = (attempts: number = 0) => {
            if (attempts > 20) {
                console.warn("[Activate Fellow] ⚠️ Compose editor did not appear");
                return;
            }

            // Find the last compose editor (the one that just opened)
            const editors = document.querySelectorAll(
                'div[role="textbox"][contenteditable="true"].editable'
            );
            const editor = editors[editors.length - 1] as HTMLElement;

            if (editor && editor.offsetHeight > 0) {
                // Clear existing content and insert reply
                editor.focus();
                
                // Small delay to ensure Gmail finishes initializing the editor
                setTimeout(() => {
                    // Gmail pre-fills the editor with a blank line and the quoted text.
                    // We need to insert our reply BEFORE the quoted text.
                    const firstChild = editor.firstElementChild;
                    
                    // Create formatted reply content
                    const replyDiv = document.createElement("div");
                    replyDiv.dir = "ltr";
                    
                    // Split by newlines and create proper paragraph elements
                    const lines = replyContent.split("\n");
                    lines.forEach((line, index) => {
                        const lineDiv = document.createElement("div");
                        lineDiv.dir = "ltr";
                        lineDiv.textContent = line || "";
                        if (!line) {
                            lineDiv.appendChild(document.createElement("br"));
                        }
                        
                        if (firstChild) {
                            editor.insertBefore(lineDiv, firstChild);
                        } else {
                            editor.appendChild(lineDiv);
                        }
                    });

                    // Trigger input event so Gmail detects the change
                    editor.dispatchEvent(new Event("input", { bubbles: true }));
                    
                    console.log("[Activate Fellow] ✅ Reply content inserted");
                }, 200);
            } else {
                setTimeout(() => waitForEditor(attempts + 1), 150);
            }
        };

        // Start waiting for the editor after a short delay
        setTimeout(() => waitForEditor(), 300);
    }

    /**
     * Inject CSS for chip animations into the page.
     */
    private injectChipStyles() {
        const styleId = "af-reply-chip-styles";
        if (document.getElementById(styleId)) return;

        const style = document.createElement("style");
        style.id = styleId;
        style.textContent = `
            @keyframes af-chip-shimmer {
                0% { background-position: 200% 0; }
                100% { background-position: -200% 0; }
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * Remove any previously injected chips.
     */
    cleanup() {
        if (this.currentChipContainer) {
            this.currentChipContainer.remove();
            this.currentChipContainer = null;
        }
        // Also clean up any orphaned chips
        document.querySelectorAll(".af-reply-suggestions").forEach(el => el.remove());
    }
}
