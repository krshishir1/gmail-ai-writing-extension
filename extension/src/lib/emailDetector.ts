/**
 * Gmail Email Thread Detector
 * 
 * Detects when a user opens an email in Gmail's SPA and extracts
 * the full thread as structured data, including unsubscribe detection.
 * 
 * For personal emails (no unsubscribe link), triggers the Reply Assistant.
 */

import { ReplyAssistant } from "./replyAssistant";

export interface EmailMessage {
    sender_name: string;
    sender_email: string;
    subject: string;
    body: string;
    is_unsubscribe_present: boolean;
}

export class EmailThreadDetector {
    private lastHash: string = "";
    private debounceTimer: ReturnType<typeof setTimeout> | null = null;
    private replyAssistant: ReplyAssistant;

    constructor() {
        console.log("[Activate Fellow] 📧 EmailThreadDetector initialized");
        this.lastHash = location.hash;
        this.replyAssistant = new ReplyAssistant();
        this.startWatching();
    }

    private startWatching() {
        window.addEventListener("hashchange", () => this.onHashChange());

        // Polling fallback for Gmail SPA
        setInterval(() => {
            if (location.hash !== this.lastHash) {
                this.onHashChange();
            }
        }, 1000);
    }

    private onHashChange() {
        const hash = location.hash;
        this.lastHash = hash;

        // Gmail email thread URLs: #inbox/FMfcg..., #sent/FMfcg..., #all/FMfcg...
        const isEmailView = /^#[a-z]+\/[A-Za-z0-9]+/.test(hash) 
            && !hash.endsWith("/compose")
            && hash.split("/").pop()!.length > 10;

        if (isEmailView) {
            console.log(`[Activate Fellow] 📧 Email view detected: ${hash}`);
            this.waitForThreadAndParse();
        } else {
            // Left the email view — clean up suggestions
            this.replyAssistant.cleanup();
        }
    }

    private waitForThreadAndParse() {
        if (this.debounceTimer) clearTimeout(this.debounceTimer);

        let attempts = 0;
        const maxAttempts = 20;

        const tryParse = () => {
            attempts++;
            const messages = this.parseThread();

            if (messages.length > 0) {
                console.log(`[Activate Fellow] ✅ Thread parsed (${messages.length} message${messages.length > 1 ? 's' : ''}):`, messages);

                // Check if any message has an unsubscribe link
                const hasUnsubscribe = messages.some(m => m.is_unsubscribe_present);

                if (hasUnsubscribe) {
                    console.log("[Activate Fellow] 📰 Newsletter detected (unsubscribe link found). Skipping reply assistant.");
                } else {
                    console.log("[Activate Fellow] 👤 Personal email detected. Triggering reply assistant...");
                    this.replyAssistant.showSuggestions(messages, this.lastHash);
                }
                return;
            }

            if (attempts < maxAttempts) {
                this.debounceTimer = setTimeout(tryParse, 300);
            } else {
                console.warn("[Activate Fellow] ⚠️ Could not parse thread after max attempts");
            }
        };

        this.debounceTimer = setTimeout(tryParse, 500);
    }

    /**
     * Parse the currently visible email thread from the Gmail DOM.
     */
    parseThread(): EmailMessage[] {
        const messages: EmailMessage[] = [];

        // 1. Get the subject line
        const subjectEl = document.querySelector('h2.hP') 
            || document.querySelector('h2[data-thread-perm-id]')
            || document.querySelector('[role="main"] h2');
        const subject = subjectEl?.textContent?.trim() || "";

        if (!subject) return messages;

        // 2. Detect unsubscribe at the thread level
        //    Gmail shows unsubscribe links in the header area and in email bodies
        const threadUnsubscribe = this.detectUnsubscribe();

        // 3. Find all individual message containers
        const messageContainers = document.querySelectorAll('[role="main"] .gs');

        if (messageContainers.length === 0) {
            // Fallback: single message view
            const singleBody = document.querySelector('[role="main"] .a3s');
            if (singleBody) {
                const senderEl = document.querySelector('[role="main"] .gD');
                messages.push({
                    sender_name: senderEl?.getAttribute('name') || senderEl?.textContent?.trim() || "Unknown",
                    sender_email: senderEl?.getAttribute('email') || "",
                    subject,
                    body: this.extractTextContent(singleBody as HTMLElement),
                    is_unsubscribe_present: threadUnsubscribe,
                });
            }
            return messages;
        }

        // 4. Iterate over each message in the thread
        messageContainers.forEach((container) => {
            const senderEl = container.querySelector('.gD');
            const sender_name = senderEl?.getAttribute('name') 
                || senderEl?.textContent?.trim() 
                || "Unknown";
            const sender_email = senderEl?.getAttribute('email') || "";

            const bodyEl = container.querySelector('.a3s');
            
            if (bodyEl) {
                const body = this.extractTextContent(bodyEl as HTMLElement);
                
                // Check for per-message unsubscribe
                const messageUnsubscribe = threadUnsubscribe || this.hasUnsubscribeInElement(bodyEl as HTMLElement);
                
                if (body.trim()) {
                    messages.push({ sender_name, sender_email, subject, body, is_unsubscribe_present: messageUnsubscribe });
                }
            } else {
                const snippetEl = container.querySelector('.y2');
                const snippet = snippetEl?.textContent?.trim() || "";
                
                if (sender_email || snippet) {
                    messages.push({
                        sender_name,
                        sender_email,
                        subject,
                        body: snippet ? `[Collapsed] ${snippet}` : "[Collapsed message]",
                        is_unsubscribe_present: threadUnsubscribe,
                    });
                }
            }
        });

        return messages;
    }

    /**
     * Detect unsubscribe links in the thread view.
     * Checks both Gmail's header area and message bodies.
     */
    private detectUnsubscribe(): boolean {
        const mainContent = document.querySelector('[role="main"]');
        if (!mainContent) return false;

        // 1. Check Gmail's header unsubscribe link
        //    Gmail shows "Unsubscribe" link in the email header for mailing lists
        const headerUnsubscribe = mainContent.querySelector('span[role="button"]');
        if (headerUnsubscribe && /unsubscribe/i.test(headerUnsubscribe.textContent || "")) {
            return true;
        }

        // 2. Check for unsubscribe links in the email body
        const allLinks = mainContent.querySelectorAll('a');
        for (const link of allLinks) {
            const href = link.getAttribute('href') || "";
            const text = link.textContent || "";
            
            if (
                /unsubscribe/i.test(href) || 
                /unsubscribe/i.test(text) ||
                /opt.?out/i.test(href) ||
                /email.?preferences/i.test(href) ||
                /manage.?subscription/i.test(href)
            ) {
                return true;
            }
        }

        // 3. Check for "List-Unsubscribe" indicators in Gmail's UI
        const allText = mainContent.textContent || "";
        if (/unsubscribe/i.test(allText) && /mailing\s*list/i.test(allText)) {
            return true;
        }

        return false;
    }

    /**
     * Check a specific element for unsubscribe links.
     */
    private hasUnsubscribeInElement(el: HTMLElement): boolean {
        const links = el.querySelectorAll('a');
        for (const link of links) {
            const href = link.getAttribute('href') || "";
            const text = link.textContent || "";
            if (/unsubscribe/i.test(href) || /unsubscribe/i.test(text)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Extract clean text content from an HTML element.
     */
    private extractTextContent(el: HTMLElement): string {
        const clone = el.cloneNode(true) as HTMLElement;

        clone.querySelectorAll('.gmail_quote').forEach(q => q.remove());
        clone.querySelectorAll('.gmail_signature').forEach(s => s.remove());

        clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
        clone.querySelectorAll('div, p, li, tr, h1, h2, h3, h4, h5, h6').forEach(block => {
            block.insertAdjacentText('afterend', '\n');
        });

        let text = clone.textContent || "";
        text = text
            .split('\n')
            .map(line => line.trim())
            .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
            .join('\n')
            .trim();

        return text;
    }

    destroy() {
        if (this.debounceTimer) clearTimeout(this.debounceTimer);
        this.replyAssistant.cleanup();
    }
}
