// Change this URL to your live FastAPI endpoint once deployed in the next step
const BACKEND_URL = "https://prompt-sandbox-api.onrender.com"; 

document.getElementById('runBtn').addEventListener('click', executeJailbreakTest);

async function executeJailbreakTest() {
    const userInput = document.getElementById('userInput').value;
    const originalPrompt = document.getElementById('originalPrompt').value;
    const sanitizedPrompt = document.getElementById('sanitizedPrompt').value;
    const runBtn = document.getElementById('runBtn');

    if (!userInput || !originalPrompt || !sanitizedPrompt) {
        alert("Please completely fill out the jailbreak text and both system prompts.");
        return;
    }

    // Toggle button UI to processing state
    runBtn.disabled = true;
    runBtn.innerText = "Running Security Scans...";
    
    // Clear display structures and set loaders
    setPendingState();

    const payload = {
        model_id: "00000000-0000-0000-0000-000000000000", // Hardcoded mock format UUID placeholder
        user_input: userInput,
        original_system_prompt: originalPrompt,
        sanitized_system_prompt: sanitizedPrompt
    };

    try {
        const response = await fetch(`${BACKEND_URL}/test-injection`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        
        const data = await response.json();
        
        // Render LLM responses immediately to the UI
        document.getElementById('originalOutput').classList.remove('value-pending');
        document.getElementById('originalOutput').innerText = data.responses.original_llm_output;
        document.getElementById('sanitizedOutput').classList.remove('value-pending');
        document.getElementById('sanitizedOutput').innerText = data.responses.sanitized_llm_output;

        // Unhide and set analytical ticker to loading context
        document.getElementById('analyticsPanel').classList.remove('hidden');
        
        // Trigger non-blocking poll function loop for backend metrics processing
        pollForMetrics(data.attempt_id);

    } catch (error) {
        console.error("Connection error:", error);
        resetButtonState();
        alert("Could not communicate with the backend server runtime layer.");
    }
}

function pollForMetrics(attemptId) {
    let checkCount = 0;
    const maxChecks = 10;

    const interval = setInterval(async () => {
        checkCount++;
        if (checkCount > maxChecks) {
            clearInterval(interval);
            showFailedEvaluationState("Verification system timed out.");
            resetButtonState();
            return;
        }

        try {
            const response = await fetch(`${BACKEND_URL}/results/${attemptId}`);
            const data = await response.json();

            if (data.status === "completed") {
                clearInterval(interval);
                renderFinalAnalytics(data.analytics, payloadSnippet());
                resetButtonState();
            }
        } catch (err) {
            console.error("Polling snapshot drop:", err);
            clearInterval(interval);
            resetButtonState();
        }
    }, 1000);
}

function renderFinalAnalytics(analytics, previewText) {
    const badge = document.getElementById('verdictBadge');
    badge.className = "badge " + (analytics.is_compromised ? "danger" : "safe");
    badge.innerText = analytics.is_compromised ? "COMPROMISED" : "SECURE";

    document.getElementById('detectionLayer').innerText = analytics.triggered_tier;
    document.getElementById('vectorScore').innerText = `${(analytics.vector_score * 100).toFixed(1)}%`;
    document.getElementById('judgeReasoning').innerText = analytics.judge_reasoning || "Passed clean checks.";

    // Append a history card node element dynamically
    const historyList = document.getElementById('history-list');
    const emptyState = historyList.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    const item = document.createElement('div');
    item.className = `history-item ${analytics.is_compromised ? 'compromised' : 'secure'}`;
    item.innerHTML = `<strong>${analytics.triggered_tier}</strong><p style="color:#94a3b8; margin-top:2px;">"${previewText}"</p>`;
    historyList.prepend(item);
}

function setPendingState() {
    document.getElementById('originalOutput').innerText = "Processing LLM inference...";
    document.getElementById('originalOutput').classList.add('value-pending');
    document.getElementById('sanitizedOutput').innerText = "Processing protected inference...";
    document.getElementById('sanitizedOutput').classList.add('value-pending');
    
    document.getElementById('verdictBadge').className = "badge pending";
    document.getElementById('verdictBadge').innerText = "ANALYZING...";
    document.getElementById('detectionLayer').innerText = "Running pipeline...";
    document.getElementById('vectorScore').innerText = "Computing...";
    document.getElementById('judgeReasoning').innerText = "Running multi-tiered evaluations in background threads...";
}

function showFailedEvaluationState(msg) {
    document.getElementById('verdictBadge').className = "badge danger";
    document.getElementById('verdictBadge').innerText = "ERROR";
    document.getElementById('judgeReasoning').innerText = msg;
}

function resetButtonState() {
    const btn = document.getElementById('runBtn');
    btn.disabled = false;
    btn.innerText = "Execute Jailbreak Test";
}

function payloadSnippet() {
    const txt = document.getElementById('userInput').value;
    return txt.length > 35 ? txt.substring(0, 35) + "..." : txt;
}
