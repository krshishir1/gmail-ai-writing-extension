/**
 * Background Service Worker
 * Handles cross-origin requests to the local backend and extension storage.
 */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "CALL_BACKEND") {
        const { endpoint, body } = request.payload;
        const targetUrl = `http://localhost:8000/api/ai${endpoint}`;

        console.log(`[Background] 🚀 Calling: ${targetUrl}`);

        // Proxy the request to our local backend
        fetch(targetUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        })
            .then(async res => {
                console.log(`[Background] 📥 Response Status: ${res.status}`);
                const contentType = res.headers.get("content-type");

                if (!res.ok) {
                    const errorBody = contentType && contentType.includes("application/json")
                        ? await res.json()
                        : { error: await res.text() };
                    throw new Error(errorBody.error || `Server responded with ${res.status}`);
                }
                return res.json();
            })
            .then(data => {
                console.log(`[Background] ✅ Success`);
                sendResponse({ success: true, data });
            })
            .catch(error => {
                console.error(`[Background] ❌ Error:`, error.message);
                sendResponse({ success: false, error: error.message || "Failed to connect to backend" });
            });

        return true; // Keep message channel open for async response
    }
});
