
'use strict';

document.addEventListener('DOMContentLoaded', () => {

    const R = window.OrinRisk;
    const get = id => document.getElementById(id);

    if (!R || !get('risk')) {
        console.error('Risk module unavailable');
        return;
    }

    const panel = get('risk').closest('section');

    panel.style.borderColor = 'var(--neon)';

    panel.innerHTML = `
    <h3>ORIN SMART RISK ENGINE V6</h3>

    <p id="riskState" class="status">
    Checking risk engine...
    </p>

    <label>Daily profit limit ($)</label>
    <input id="profit" type="number" min="1">

    <label>Daily loss limit ($)</label>
    <input id="loss" type="number" min="1">

    <label>Maximum daily trades</label>
    <input id="limit" type="number" min="1" max="100">

    <label>Loss cooldown (minutes)</label>
    <input id="cooldown" type="number" min="1" max="1440">

    <button id="saveRiskV6">SAVE LIMITS</button>

    <p id="risk" class="status"></p>

    <h3>DAILY PERFORMANCE</h3>

    <div id="riskStats" class="result"></div>

    <h3>MANUAL TRADE RECORD</h3>

    <label>Market pair</label>
    <input id="riskPair" type="text" value="EUR/USD">

    <label>Direction</label>
    <select id="riskDirection">
        <option value="CALL">BUY / CALL</option>
        <option value="PUT">SELL / PUT</option>
    </select>

    <label>Trade amount ($)</label>
    <input id="riskAmount" type="number" min="0.01" step="0.01" value="5">

    <label>Actual net profit or loss ($)</label>
    <input id="riskPnl" type="number" step="0.01"
    placeholder="Example: 4 or -5">

    <button class="buy" id="recordRiskTrade">
    RECORD RESULT
    </button>

    <h3>SAFETY CONTROL</h3>

    <button class="stop" id="lockRiskDay">
    LOCK TODAY
    </button>

    <button class="stop" id="riskEmergency">
    EMERGENCY STOP
    </button>

    <button id="resumeRisk">
    RESUME MONITORING
    </button>

    <h3>DAILY TRADE HISTORY</h3>

    <div id="riskHistory" class="result history"></div>

    <small>
    Manual records only. Risk limits control ORIN
    monitoring, not external broker accounts.
    </small>
    `;

    function notify(message) {
        get('risk').textContent = message;
    }

    function loadSettings() {

        const s = R.status().settings;

        get('profit').value = s.profitLimit;
        get('loss').value = s.lossLimit;
        get('limit').value = s.maxTrades;
        get('cooldown').value = s.cooldownMinutes;
    }

    function stopMonitoring() {

        if (typeof disconnectLive === 'function') {
            disconnectLive(false);
        }

        const api = window.OrinAndroid;

        if (api && typeof api.stopVoice === 'function') {
            api.stopVoice();
        }
    }

    let previousAllowed = null;

    function renderRisk() {

        const s = R.status();

        get('riskState').textContent =
            s.allowed
            ? 'RISK ENGINE ACTIVE'
            : 'MONITORING BLOCKED: ' + s.message;

        get('riskState').style.color =
            s.allowed ? '#00ff88' : '#ff4268';

        const minutes = Math.floor(s.cooldownSeconds / 60);
        const seconds = s.cooldownSeconds % 60;

        get('riskStats').textContent = [
            'DATE: ' + s.date,
            'TOTAL TRADES: ' + s.totalTrades,
            'WIN: ' + s.wins,
            'LOSS: ' + s.losses,
            'DRAW: ' + s.draws,
            'WIN RATE: ' + s.winRate + '%',
            'GROSS PROFIT: $' + s.grossProfit.toFixed(2),
            'GROSS LOSS: $' + s.grossLoss.toFixed(2),
            'NET P/L: $' + s.netProfit.toFixed(2),
            'REMAINING TRADES: ' + s.remainingTrades,
            'COOLDOWN: ' + minutes + 'm ' + seconds + 's',
            'DAILY LOCK: ' + (s.locked ? 'YES' : 'NO'),
            'EMERGENCY: ' + (s.emergency ? 'ACTIVE' : 'OFF')
        ].join('\n');

        const lockedSettings =
            s.totalTrades > 0 || s.locked || s.storageError;

        ['profit', 'loss', 'limit', 'cooldown', 'saveRiskV6']
        .forEach(id => {
            get(id).disabled = lockedSettings;
        });

        if (!s.allowed && previousAllowed !== false) {
            stopMonitoring();
        }

        previousAllowed = s.allowed;

        if (get('startScannerButton')) {
            const scanner = window.OrinScanner;

            const running = scanner &&
                scanner.getStatus().running;

            get('startScannerButton').disabled =
                !s.allowed || Boolean(running) ||
                (typeof stopped !== 'undefined' && stopped);
        }
    }

    function renderTradeHistory() {

        const records = R.history();
        const box = get('riskHistory');

        box.replaceChildren();

        if (!records.length) {
            box.textContent = 'No trade records today.';
            return;
        }

        records.forEach(t => {

            const row = document.createElement('div');

            row.className = 'history-item';

            row.style.color =
                t.pnl > 0 ? '#00ff88' :
                t.pnl < 0 ? '#ff4268' : '#ffffff';

            row.textContent = [
                new Date(t.time).toLocaleTimeString(),
                t.symbol + ' | ' + t.direction,
                'AMOUNT: $' + t.amount.toFixed(2),
                'RESULT: ' + t.result,
                'NET P/L: $' + t.pnl.toFixed(2)
            ].join('\n');

            box.append(row);
        });
    }

    get('saveRiskV6').onclick = () => {

        const result = R.configure({
            profitLimit: get('profit').value,
            lossLimit: get('loss').value,
            maxTrades: get('limit').value,
            cooldownMinutes: get('cooldown').value
        });

        notify(result.success
            ? 'Risk limits saved successfully'
            : result.reason);

        loadSettings();
        renderRisk();
    };

    get('recordRiskTrade').onclick = () => {

        const amount = Number(get('riskAmount').value);
        const rawPnl = get('riskPnl').value.trim();
        const pnl = Number(rawPnl);

        if (!rawPnl || !Number.isFinite(pnl) ||
            !Number.isFinite(amount) || amount <= 0) {

            notify('Enter a valid actual trade result');
            return;
        }

        if (!get('riskPair').value.trim()) {
            notify('Enter market pair');
            return;
        }

        if (!confirm('Save this completed trade result?')) {
            return;
        }

        const result = R.recordTrade({
            symbol: get('riskPair').value.trim(),
            direction: get('riskDirection').value,
            amount: amount,
            pnl: pnl
        });

        if (result.success) {
            notify('Trade result recorded');
            get('riskPnl').value = '';
        } else {
            notify(result.reason);
        }

        renderRisk();
        renderTradeHistory();
    };

    get('lockRiskDay').onclick = () => {

        if (!confirm('Lock ORIN monitoring for today?')) {
            return;
        }

        R.lockDay('Manual daily lock');

        stopMonitoring();
        renderRisk();

        notify('Daily monitoring locked');
    };

    const originalStop = window.stop;

    window.stop = function() {

        R.emergencyStop();

        if (typeof originalStop === 'function') {
            originalStop();
        }

        stopMonitoring();
        renderRisk();

        notify('Emergency stop saved');
    };

    get('riskEmergency').onclick = () => {
        window.stop();
    };

    get('resumeRisk').onclick = () => {

        if (!confirm('Clear emergency stop?')) {
            return;
        }

        const s = R.resume();

        if (s.allowed && typeof demo === 'function') {
            demo();
        }

        renderRisk();

        notify(s.allowed
            ? 'Monitoring available'
            : s.message);
    };

    function protect(name) {

        const original = window[name];

        if (typeof original !== 'function') {
            return;
        }

        window[name] = function(...args) {

            const s = R.status();

            if (!s.allowed) {

                notify(s.message);

                if (get('status')) {
                    get('status').textContent = s.message;
                }

                if (get('scannerStatus')) {
                    get('scannerStatus').textContent = s.message;
                }

                return null;
            }

            return original.apply(this, args);
        };
    }

    [
        'startScanner',
        'connectLive',
        'refreshLive',
        'scan',
        'voice',
        'demo'
    ].forEach(protect);

    const heading = document.querySelector('h1');

    if (heading) {
        heading.textContent = 'ORIN AI V6';
    }

    document.title = 'ORIN AI V6';

    const footer = document.querySelector(
        '#terminal > small:last-child'
    );

    if (footer) {
        footer.textContent =
            'ORIN AI V6 | SMART RISK TERMINAL';
    }

    loadSettings();
    renderRisk();
    renderTradeHistory();

    setInterval(renderRisk, 1000);

});
