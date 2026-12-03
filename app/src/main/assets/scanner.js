
'use strict';

window.OrinScanner = (() => {

    const version = '5.0';

    const frames = [
        'M1', 'M3', 'M5', 'M15',
        'M30', 'H1', 'H4'
    ];

    const markets = {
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
    let timer = null;
    let generation = 0;
    let history = [];
    let position = 0;
    let config = null;
    let busy = false;

    const bridge = () =>
        window.OrinAndroid || null;

    function notify(message) {
        if (
            config &&
            typeof config.onStatus === 'function'
        ) {
            config.onStatus(message);
        }
    }

    function speak(result) {

        if (!config || !config.voice) return;

        const api = bridge();

        if (
            !api ||
            typeof api.speak !== 'function'
        ) return;

        const lang = config.lang === 'bn-BD'
            ? 'bn-BD'
            : 'en-US';

        const message = lang === 'bn-BD'
            ? result.voiceBN
            : result.voiceEN;

        if (message) {
            api.speak(message, lang);
        }
    }

    function remember(result) {

        history.unshift({
            ...result,
            scannedAt: Date.now()
        });

        history = history.slice(0, 100);
    }

    function reject(reason) {
        return {
            success: false,
            bias: 'NO TRADE',
            reason: reason,
            verifiedPrediction: false,
            voiceEN: 'Analysis unavailable.',
            voiceBN: 'বিশ্লেষণ করা সম্ভব হয়নি।'
        };
    }

    function scanOne(market, pair, frame) {

        const api = bridge();

        if (!api) {
            return reject(
                'Android engine unavailable'
            );
        }

        if (
            !window.OrinAnalysis ||
            typeof window.OrinAnalysis.analyze
                !== 'function'
        ) {
            return reject(
                'V4 analysis engine unavailable'
            );
        }

        if (
            !markets[market] ||
            !markets[market].includes(pair) ||
            !frames.includes(frame)
        ) {
            return reject('Invalid market selection');
        }

        if (
            market === 'Forex' &&
            frame === 'M3'
        ) {
            return reject(
                'Forex M3 unsupported'
            );
        }

        try {

            let raw;

            if (market === 'Forex') {

                if (
                    typeof api.getForexCandles
                        !== 'function'
                ) {
                    return reject(
                        'Forex engine unavailable'
                    );
                }

                if (
                    typeof api.hasForexKey ===
                        'function' &&
                    !api.hasForexKey()
                ) {
                    return reject(
                        'Forex API key required'
                    );
                }

                raw = api.getForexCandles(
                    pair, frame
                );

            } else {

                if (
                    typeof api.getCryptoCandles
                        !== 'function'
                ) {
                    return reject(
                        'Crypto engine unavailable'
                    );
                }

                raw = api.getCryptoCandles(
                    pair, frame
                );
            }

            const data = JSON.parse(raw);

            if (!data || data.success !== true) {
                return reject(
                    data?.error ||
                    'Provider request failed'
                );
            }

            const expectedSource =
                market === 'Forex'
                ? 'Twelve Data'
                : 'Binance Spot';

            if (
                data.source !== expectedSource ||
                data.symbol !== pair ||
                data.timeframe !== frame
            ) {
                return reject(
                    'Provider data mismatch'
                );
            }

            return window.OrinAnalysis.analyze(
                data
            );

        } catch (error) {

            return reject(
                'Market data request failed'
            );
        }
    }

    function tick(token) {

        if (
            !running ||
            token !== generation ||
            busy
        ) return;

        busy = true;

        try {

            const pair = config.pairs[
                position % config.pairs.length
            ];

            position++;

            notify(
                'Scanning ' + pair +
                ' | ' + config.frame
            );

            const result = scanOne(
                config.market,
                pair,
                config.frame
            );

            if (
                !running ||
                token !== generation
            ) return;

            const report = {
                ...result,
                symbol: pair,
                timeframe: config.frame
            };

            remember(report);

            if (
                typeof config.onResult
                    === 'function'
            ) {
                config.onResult(report);
            }

            if (
                !running ||
                token !== generation
            ) return;

            if (report.success) {

                notify(
                    'Analysis complete: ' + pair
                );

                speak(report);

            } else {

                notify(
                    'Scanner stopped: ' +
                    report.reason
                );

                stop(false);
            }

        } catch (error) {

            notify('Scanner error');
            stop(false);

        } finally {

            busy = false;

            if (
                running &&
                token === generation
            ) {
                timer = setTimeout(
                    () => tick(token),
                    config.interval
                );
            }
        }
    }

    function start(settings = {}) {

        stop(false);

        const market =
            settings.market || 'Forex';

        const frame =
            settings.frame || 'M1';

        if (
            !markets[market] ||
            !frames.includes(frame)
        ) {
            return {
                success: false,
                error: 'Invalid scanner settings'
            };
        }

        if (
            market === 'Forex' &&
            frame === 'M3'
        ) {
            return {
                success: false,
                error: 'Forex M3 unsupported'
            };
        }

        const selected =
            Array.isArray(settings.pairs)
            ? settings.pairs
            : markets[market];

        const pairs = [...new Set(selected)]
            .filter(p =>
                markets[market].includes(p)
            );

        if (!pairs.length) {
            return {
                success: false,
                error: 'No valid market pairs'
            };
        }

        const minimum =
            market === 'Forex'
            ? 60000
            : 30000;

        const requested =
            Number(settings.interval);

        config = {
            market: market,
            frame: frame,
            pairs: pairs,
            interval: Math.max(
                minimum,
                Number.isFinite(requested)
                    ? requested
                    : minimum
            ),
            voice: settings.voice === true,
            lang: settings.lang || 'bn-BD',
            onStatus: settings.onStatus,
            onResult: settings.onResult
        };

        position = 0;
        running = true;

        const token = ++generation;

        notify('ORIN V5 Scanner started');

        timer = setTimeout(
            () => tick(token),
            0
        );

        return {
            success: true,
            version: version,
            market: market,
            frame: frame,
            pairs: pairs.length,
            interval: config.interval
        };
    }

    function stop(showStatus = true) {

        running = false;
        generation++;

        clearTimeout(timer);
        timer = null;

        const api = bridge();

        if (
            api &&
            typeof api.stopVoice === 'function'
        ) {
            try {
                api.stopVoice();
            } catch (error) {}
        }

        if (showStatus) {
            notify('ORIN V5 Scanner stopped');
        }
    }

    function getHistory() {
        return JSON.parse(
            JSON.stringify(history)
        );
    }

    function clearHistory() {
        history = [];
    }

    function getStatus() {
        return {
            version: version,
            running: running,
            busy: busy,
            market: config?.market || null,
            timeframe: config?.frame || null,
            historyCount: history.length,
            realTradeExecution: false
        };
    }

    document.addEventListener(
        'visibilitychange',
        () => {
            if (document.hidden) stop();
        }
    );

    return Object.freeze({
        version: version,
        start: start,
        stop: stop,
        scanOne: scanOne,
        getHistory: getHistory,
        clearHistory: clearHistory,
        getStatus: getStatus
    });

})();
