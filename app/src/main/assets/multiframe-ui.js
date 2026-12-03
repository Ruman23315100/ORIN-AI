
/* ORIN AI V7
   Multi-Timeframe Dashboard Integration
   Read-only technical analysis
*/

(function () {

    'use strict';

    document.addEventListener('DOMContentLoaded', () => {

        const M = window.OrinMultiFrame;
        const R = window.OrinRisk;

        const get = id => document.getElementById(id);

        if (!M || !get('scannerPanel')) {
            console.error('V7 module unavailable');
            return;
        }

        const panel = document.createElement('section');

        panel.id = 'multiFramePanel';
        panel.style.borderColor = 'var(--neon)';

        panel.innerHTML = `
        <h3>ORIN MULTI-TIMEFRAME ENGINE V7</h3>

        <p id="mtfStatus" class="status">
        MULTI-TIMEFRAME ENGINE READY
        </p>

        <label>Market</label>

        <select id="mtfMarket">
            <option value="Forex">Forex</option>
            <option value="Crypto">Crypto</option>
        </select>

        <label>Market Pair</label>

        <select id="mtfPair"></select>

        <label>Base Timeframe</label>

        <select id="mtfFrame"></select>

        <p id="mtfGroup" class="status"></p>

        <label>Voice Language</label>

        <select id="mtfLang">
            <option value="bn-BD">বাংলা</option>
            <option value="en-US">English</option>
        </select>

        <label>
        <input type="checkbox" id="mtfAutoVoice">
        Automatic Voice Report
        </label>

        <p>
        <button class="buy" id="mtfStart">
        START ANALYSIS
        </button>

        <button class="stop" id="mtfStop">
        STOP ANALYSIS
        </button>

        <button id="mtfVoice">
        VOICE REPORT
        </button>
        </p>

        <h3>INDICATOR AGREEMENT</h3>

        <h2 id="mtfScore">--</h2>

        <div style="background:#080c15;
        height:12px;border-radius:10px;
        overflow:hidden">

        <div id="mtfBar"
        style="height:100%;width:0%;
        background:#00dcff"></div>

        </div>

        <h3>MARKET BIAS</h3>

        <h2 id="mtfBias">NO TRADE</h2>

        <h3>TIMEFRAME CONFIRMATION</h3>

        <div id="mtfDetails" class="result">
        Waiting for market analysis.
        </div>

        <h3>FINAL ANALYSIS REPORT</h3>

        <div id="mtfReport" class="result">
        No verified prediction.
        </div>

        <small>
        Agreement score is not a win probability.
        Provider data may be delayed.
        No automatic trade execution.
        </small>
        `;

        get('scannerPanel').after(panel);

        const pairs = {

            Forex: [
                'EUR/USD',
                'GBP/USD',
                'USD/JPY',
                'AUD/USD',
                'USD/CAD',
                'USD/CHF',
                'NZD/USD',
                'EUR/JPY',
                'GBP/JPY'
            ],

            Crypto: [
                'BTC/USDT',
                'ETH/USDT',
                'SOL/USDT',
                'BNB/USDT',
                'XRP/USDT'
            ]

        };

        let running = false;
        let token = 0;
        let lastResult = null;
        let lastRequest = 0;
        let resultTime = 0;

        function status(message) {

            get('mtfStatus').textContent = message;

        }

        function fill(id, values) {

            get(id).replaceChildren();

            values.forEach(value => {

                get(id).add(new Option(value, value));

            });

        }

        function allowed() {

            try {

                return Boolean(
                    R &&
                    R.status().allowed &&
                    !document.hidden &&
                    !(typeof stopped !== 'undefined' && stopped)
                );

            } catch (e) {

                return false;

            }

        }

        function resetResult() {

            lastResult = null;
            resultTime = 0;

            get('mtfScore').textContent = '--';
            get('mtfBar').style.width = '0%';
            get('mtfBias').textContent = 'NO TRADE';
            get('mtfBias').style.color = '#ffffff';

            get('mtfDetails').textContent =
                'Waiting for market analysis.';

            get('mtfReport').textContent =
                'No verified prediction.';

        }

        function stopAnalysis(message) {

            token++;
            running = false;

            resetResult();

            get('mtfStart').disabled = !allowed();

            const api = window.OrinAndroid;

            if (api && typeof api.stopVoice === 'function') {
                api.stopVoice();
            }

            status(message || 'Analysis stopped');

        }

        function updateGroup() {

            const group = M.getFrames(
                get('mtfFrame').value,
                get('mtfMarket').value
            );

            get('mtfGroup').textContent =
                'Confirmation: ' + group.join(' + ');

        }

        function updateMarket() {

            stopAnalysis('Market selection updated');

            const market = get('mtfMarket').value;

            fill('mtfPair', pairs[market]);

            fill(
                'mtfFrame',
                market === 'Forex'
                    ? ['M1','M5','M15','M30','H1']
                    : ['M1','M3','M5','M15','M30','H1']
            );

            updateGroup();

        }

        function speak() {

            if (!allowed() || !lastResult) {

                status('Voice report unavailable');
                return;

            }

            if (Date.now() - resultTime > 60000) {

                stopAnalysis('Report expired. Analyze again.');
                return;

            }

            const api = window.OrinAndroid;
            const lang = get('mtfLang').value;

            const message = lang === 'bn-BD'
                ? lastResult.voiceBN
                : lastResult.voiceEN;

            if (
                api &&
                typeof api.speak === 'function' &&
                typeof message === 'string'
            ) {

                api.speak(message, lang);

            } else {

                status('Android voice unavailable');

            }

        }

        function render(result) {

            lastResult = result;
            resultTime = Date.now();

            const score = Math.max(
                0,
                Math.min(100, Number(result.score) || 0)
            );

            get('mtfScore').textContent =
                score + ' / 100';

            get('mtfBar').style.width =
                score + '%';

            get('mtfBias').textContent =
                result.bias || 'NO TRADE';

            get('mtfBias').style.color =
                result.success
                ? (
                    result.bias === 'BULLISH BIAS'
                    ? '#00ff88'
                    : '#ff4268'
                )
                : '#ffd700';

            const details = Array.isArray(result.details)
                ? result.details
                : [];

            get('mtfDetails').textContent =
                details.length
                ? details.map(item => [

                    'TIMEFRAME: ' + item.frame,
                    'TREND: ' + item.trend,
                    'EMA 9: ' + Number(item.ema9).toPrecision(7),
                    'EMA 21: ' + Number(item.ema21).toPrecision(7),
                    'EMA 50: ' + Number(item.ema50).toPrecision(7),
                    'ATR: ' + Number(item.atr).toPrecision(5),
                    'VOLATILITY: ' + (
                        item.abnormalVolatility
                        ? 'ABNORMAL'
                        : 'NORMAL'
                    ),
                    'PATTERN: ' + item.pattern

                ].join('\n')).join('\n\n')
                : 'No valid timeframe confirmation.';

            get('mtfReport').textContent = [

                'PAIR: ' + get('mtfPair').value,

                'BASE TIMEFRAME: ' +
                    get('mtfFrame').value,

                'RESULT: ' +
                    (result.bias || 'NO TRADE'),

                'AGREEMENT SCORE: ' +
                    score + '/100',

                'ALIGNMENT: ' +
                    (result.alignment ?? '--'),

                'REASON: ' +
                    (result.reason ||
                    'Technical indicators aligned'),

                'TIME: ' +
                    new Date().toLocaleTimeString(),

                '',

                'Not a verified prediction.',
                'Score is not a win probability.'

            ].join('\n');

            if (get('mtfAutoVoice').checked) {
                speak();
            }

        }

        function wait(ms) {

            return new Promise(resolve => {
                setTimeout(resolve, ms);
            });

        }

        async function startAnalysis() {

            if (running) return;

            if (!allowed()) {

                status('Blocked by risk or safety controls');
                return;

            }

            const api = window.OrinAndroid;

            if (!api) {

                status('Android engine unavailable');
                return;

            }

            const market = get('mtfMarket').value;
            const symbol = get('mtfPair').value;
            const baseFrame = get('mtfFrame').value;

            const frames = M.getFrames(baseFrame, market);

            if (frames.length < 2) {

                status('Multiple supported timeframes required');
                return;

            }

            if (
                market === 'Forex' &&
                (
                    typeof api.hasForexKey !== 'function' ||
                    !api.hasForexKey()
                )
            ) {

                status('Configure Forex API key first');
                return;

            }

            const method = market === 'Forex'
                ? 'getForexCandles'
                : 'getCryptoCandles';

            if (typeof api[method] !== 'function') {

                status('Market provider unavailable');
                return;

            }

            if (typeof disconnectLive === 'function') {

                disconnectLive(false);

            }

            resetResult();

            running = true;

            const currentToken = ++token;

            get('mtfStart').disabled = true;

            const datasets = {};

            try {

                for (const frame of frames) {

                    const sharedRequest =
                        typeof lastRequestAt !== 'undefined'
                        ? lastRequestAt
                        : 0;

                    const elapsed = Date.now() -
                        Math.max(lastRequest, sharedRequest);

                    const delay = Math.max(
                        0,
                        60000 - elapsed
                    );

                    if (delay > 0) {

                        status(
                            'Provider cooldown before ' +
                            frame
                        );

                        await wait(delay);

                    }

                    if (
                        currentToken !== token ||
                        !allowed()
                    ) {

                        return;

                    }

                    status(
                        'Analyzing ' +
                        symbol + ' | ' + frame
                    );

                    lastRequest = Date.now();

                    if (typeof lastRequestAt !== 'undefined') {

                        lastRequestAt = lastRequest;

                    }

                    const raw = market === 'Forex'
                        ? api.getForexCandles(symbol, frame)
                        : api.getCryptoCandles(symbol, frame);

                    const data = JSON.parse(raw);

                    if (!data || data.success !== true) {

                        throw new Error(
                            frame + ': Provider request failed'
                        );

                    }

                    datasets[frame] = data;

                }

                if (
                    currentToken !== token ||
                    !allowed()
                ) {

                    return;

                }

                const result = M.analyze({

                    market,
                    symbol,
                    baseFrame,
                    datasets

                });

                render(result);

                status(
                    result.success
                    ? 'ANALYSIS COMPLETE - UNVERIFIED BIAS'
                    : 'NO TRADE - CONFIRMATION FAILED'
                );

            } catch (error) {

                if (currentToken === token) {

                    resetResult();

                    status(
                        'NO TRADE: ' +
                        error.message
                    );

                }

            } finally {

                if (currentToken === token) {

                    running = false;

                    get('mtfStart').disabled =
                        !allowed();

                }

            }

        }

        get('mtfMarket').onchange = updateMarket;

        get('mtfPair').onchange = () => {

            stopAnalysis('Pair selection updated');

        };

        get('mtfFrame').onchange = () => {

            stopAnalysis('Timeframe selection updated');

            updateGroup();

        };

        get('mtfStart').onclick = startAnalysis;

        get('mtfStop').onclick = () => {

            stopAnalysis('Analysis stopped');

        };

        get('mtfVoice').onclick = speak;

        document.addEventListener(
            'visibilitychange',
            () => {

                if (document.hidden) {

                    stopAnalysis('Paused: App hidden');

                }

            }
        );

        const previousDisconnect = window.disconnectLive;

        if (typeof previousDisconnect === 'function') {

            window.disconnectLive = function (...args) {

                stopAnalysis('Market monitoring reset');

                return previousDisconnect.apply(this, args);

            };

        }

        setInterval(() => {

            if (!allowed()) {

                if (running || lastResult) {

                    stopAnalysis(
                        'Blocked by risk or safety controls'
                    );

                }

                get('mtfStart').disabled = true;

                return;

            }

            if (
                lastResult &&
                Date.now() - resultTime > 60000
            ) {

                stopAnalysis(
                    'Report expired. Analyze again.'
                );

            }

            get('mtfStart').disabled = running;

        }, 1000);

        updateMarket();

        status(
            'ORIN V7 MULTI-TIMEFRAME ENGINE READY'
        );

        const heading = document.querySelector('h1');

        if (heading) {

            heading.textContent = 'ORIN AI V7';

        }

        document.title = 'ORIN AI V7';

        const footer = document.querySelector(
            '#terminal > small:last-child'
        );

        if (footer) {

            footer.textContent =
                'ORIN AI V7 | MULTI-TIMEFRAME TERMINAL';

        }

    });

})();
