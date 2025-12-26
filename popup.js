document.addEventListener('DOMContentLoaded', async () => {
    const mainStatusBadge = document.getElementById('mainStatusBadge');
    const safetyScoreElement = document.getElementById('safetyScore');
    const currentUrlElement = document.getElementById('currentUrl');
    const progressCircle = document.querySelector('.circular-progress');

    // Detail items
    const httpsCheckItem = document.getElementById('httpsCheck');
    const urlCheckItem = document.getElementById('urlCheck');
    const reputationCheckItem = document.getElementById('reputationCheck');

    try {
        // 1. Try to get the active tab in the current window
        let [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

        // 2. Fallback: Try the last focused window
        if (!activeTab) {
            const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
            activeTab = tabs[0];
        }

        // 3. Last fallback: Search all windows
        if (!activeTab) {
            const tabs = await chrome.tabs.query({ active: true });
            activeTab = tabs[0];
        }

        if (activeTab) {
            analyzeTab(activeTab);
        } else {
            throw new Error("No active tab found. Please reload the extension or open a new tab.");
        }

    } catch (error) {
        console.error("SafeVisit Scan Error:", error);
        mainStatusBadge.textContent = "Offline";
        safetyScoreElement.textContent = "--";
        currentUrlElement.textContent = "No page detected";
    }

    async function analyzeTab(tab) {
        if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('about:')) {
            const isSystem = tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('about:'));
            currentUrlElement.textContent = isSystem ? "System Page" : "Restricted Page";
            updateUI(isSystem ? 'Safe' : 'Protected', 100, '#6366f1');
            setCheckResult(httpsCheckItem, 'Secure', 'Browser Internal', '✅');
            setCheckResult(urlCheckItem, 'Trusted', 'System origin', '✅');
            setCheckResult(reputationCheckItem, 'Verified', 'Official browser page', '✅');
            return;
        }

        const url = new URL(tab.url);
        currentUrlElement.textContent = url.hostname;

        let finalScore = 0;

        // Perform Heuristic Checks
        const isHttps = url.protocol === 'https:';
        const isSuspicious = checkSuspiciousKeywords(url.hostname);
        const isShortened = isLinkShortener(url.hostname);

        // HTTPS Check (40 pts)
        if (isHttps) {
            finalScore += 40;
            setCheckResult(httpsCheckItem, 'Secure', 'Encrypted connection', '✅');
        } else {
            setCheckResult(httpsCheckItem, 'Unsecured', 'Plain text connection', '❌', 'danger');
        }

        // Domain Check (30 pts)
        if (!isSuspicious) {
            finalScore += 30;
            setCheckResult(urlCheckItem, 'Clean', 'No suspicious patterns', '✅');
        } else {
            setCheckResult(urlCheckItem, 'Suspicious', 'Hidden keywords detected', '⚠️', 'warning');
        }

        // Reputation / Link Shortener Check (30 pts)
        if (isShortened) {
            finalScore += 10;
            setCheckResult(reputationCheckItem, 'Shortened', 'URL might hide destination', '⚠️', 'warning');
        } else {
            finalScore += 30;
            setCheckResult(reputationCheckItem, 'Verified', 'Standard domain', '✅');
        }

        // Final UI Update
        const color = finalScore > 80 ? '#10b981' : (finalScore > 50 ? '#f59e0b' : '#ef4444');
        const status = finalScore > 80 ? 'Safe' : (finalScore > 50 ? 'Suspicious' : 'Dangerous');

        updateUI(status, finalScore, color);
    }

    function updateUI(status, score, color) {
        mainStatusBadge.textContent = status;
        mainStatusBadge.style.color = color;
        safetyScoreElement.textContent = `${score}%`;
        safetyScoreElement.style.color = color;
        progressCircle.style.background = `conic-gradient(${color} ${score * 3.6}deg, #1e293b 0deg)`;
    }

    function setCheckResult(element, title, sub, icon, statusClass = 'safe') {
        const titleEl = element.querySelector('h3');
        const subEl = element.querySelector('p');
        const iconEl = element.querySelector('.result-icon');

        titleEl.textContent = title;
        subEl.textContent = sub;
        iconEl.textContent = icon;

        if (statusClass === 'danger') titleEl.style.color = '#ef4444';
        else if (statusClass === 'warning') titleEl.style.color = '#f59e0b';
        else titleEl.style.color = '#f8fafc';
    }

    function checkSuspiciousKeywords(hostname) {
        const keywords = ['login', 'verify', 'update', 'secure', 'banking', 'account', 'signin'];
        return keywords.some(k => hostname.includes(k) && !hostname.endsWith(`.${k}.com`) && !hostname.endsWith(`.${k}.net`));
    }

    function isLinkShortener(hostname) {
        const shorteners = ['bit.ly', 't.co', 'goo.gl', 'tinyurl.com', 'is.gd', 'buff.ly'];
        return shorteners.includes(hostname);
    }
});
