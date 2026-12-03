
'use strict';

window.OrinRisk = (() => {

    const KEY = 'orin_risk_v6';

    const defaults = {
        profitLimit: 20,
        lossLimit: 10,
        maxTrades: 4,
        cooldownMinutes: 15
    };

    function today() {
        const d = new Date();

        return [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, '0'),
            String(d.getDate()).padStart(2, '0')
        ].join('-');
    }

    function freshDay() {
        return {
            date: today(),
            trades: [],
            locked: false,
            lockReason: '',
            cooldownUntil: 0
        };
    }

    let state = {
        settings: { ...defaults },
        daily: freshDay(),
        emergency: false
    };

    let storageError = false;

    try {
        const saved = JSON.parse(
            localStorage.getItem(KEY)
        );

        if (saved && saved.settings && saved.daily) {
            state = saved;
        }
    } catch (e) {
        storageError = true;
    }

    function save() {
        try {
            localStorage.setItem(
                KEY,
                JSON.stringify(state)
            );

            return true;

        } catch (e) {
            storageError = true;
            return false;
        }
    }

    function rollover() {
        if (state.daily.date !== today()) {
            state.daily = freshDay();
            save();
        }
    }

    function round(n) {
        return Math.round(n * 100) / 100;
    }

    function stats() {

        rollover();

        const trades = state.daily.trades;

        const wins = trades.filter(
            t => t.pnl > 0
        ).length;

        const losses = trades.filter(
            t => t.pnl < 0
        ).length;

        const profit = round(
            trades.reduce(
                (sum, t) => sum + Math.max(0, t.pnl),
                0
            )
        );

        const loss = round(
            trades.reduce(
                (sum, t) => sum + Math.max(0, -t.pnl),
                0
            )
        );

        return {
            date: state.daily.date,
            totalTrades: trades.length,
            wins,
            losses,
            draws: trades.length - wins - losses,
            grossProfit: profit,
            grossLoss: loss,
            netProfit: round(profit - loss),

            winRate: trades.length
                ? round(wins / trades.length * 100)
                : 0,

            remainingTrades: Math.max(
                0,
                state.settings.maxTrades - trades.length
            ),

            cooldownSeconds: Math.max(
                0,
                Math.ceil(
                    (state.daily.cooldownUntil - Date.now())
                    / 1000
                )
            ),

            locked: state.daily.locked,
            emergency: state.emergency,
            storageError
        };
    }

    function enforceLimits() {

        const s = stats();
        const cfg = state.settings;

        if (state.daily.locked) {
            return state.daily.lockReason;
        }

        let reason = '';

        if (s.netProfit >= cfg.profitLimit) {
            reason = 'Daily profit limit reached';

        } else if (s.netProfit <= -cfg.lossLimit) {
            reason = 'Daily loss limit reached';

        } else if (s.totalTrades >= cfg.maxTrades) {
            reason = 'Maximum daily trades reached';
        }

        if (reason) {
            state.daily.locked = true;
            state.daily.lockReason = reason;
            save();
        }

        return reason;
    }

    function status() {

        const reason = enforceLimits();
        const s = stats();

        let allowed = true;
        let message = 'Risk engine ready';

        if (storageError) {
            allowed = false;
            message = 'Risk storage unavailable';

        } else if (state.emergency) {
            allowed = false;
            message = 'Emergency stop active';

        } else if (state.daily.locked) {
            allowed = false;
            message = reason || 'Daily lock active';

        } else if (s.cooldownSeconds > 0) {
            allowed = false;
            message = 'Loss cooldown active';
        }

        return {
            ...s,
            allowed,
            message,
            settings: { ...state.settings }
        };
    }

    function configure(input) {

        rollover();

        if (!input || storageError) {
            return {
                success: false,
                reason: 'Settings unavailable'
            };
        }

        if (state.daily.trades.length > 0 ||
            state.daily.locked) {

            return {
                success: false,
                reason: 'Limits locked for today'
            };
        }

        const next = {
            profitLimit: Number(input.profitLimit),
            lossLimit: Number(input.lossLimit),
            maxTrades: Number(input.maxTrades),
            cooldownMinutes: Number(input.cooldownMinutes)
        };

        const valid =
            Number.isFinite(next.profitLimit) &&
            next.profitLimit > 0 &&
            Number.isFinite(next.lossLimit) &&
            next.lossLimit > 0 &&
            Number.isInteger(next.maxTrades) &&
            next.maxTrades >= 1 &&
            next.maxTrades <= 100 &&
            Number.isInteger(next.cooldownMinutes) &&
            next.cooldownMinutes >= 1 &&
            next.cooldownMinutes <= 1440;

        if (!valid) {
            return {
                success: false,
                reason: 'Invalid risk settings'
            };
        }

        state.settings = next;

        if (!save()) {
            return {
                success: false,
                reason: 'Unable to save settings'
            };
        }

        return {
            success: true,
            status: status()
        };
    }

    function recordTrade(input) {

        rollover();

        if (!input || storageError) {
            return {
                success: false,
                reason: 'Trade record unavailable'
            };
        }

        if (
            input.pnl === '' ||
            input.pnl === null ||
            input.pnl === undefined
        ) {
            return {
                success: false,
                reason: 'Enter actual trade result'
            };
        }

        const pnl = round(Number(input.pnl));
        const amount = round(Number(input.amount));

        if (
            !Number.isFinite(pnl) ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            return {
                success: false,
                reason: 'Invalid trade result'
            };
        }

        const direction = String(
            input.direction || ''
        ).toUpperCase();

        if (!['CALL', 'PUT'].includes(direction)) {
            return {
                success: false,
                reason: 'Invalid trade direction'
            };
        }

        const trade = {
            id: Date.now() + '-' +
                Math.random().toString(36).slice(2),

            symbol: String(input.symbol || 'Unknown'),
            direction,
            amount,
            pnl,
            result: pnl > 0
                ? 'WIN'
                : pnl < 0
                ? 'LOSS'
                : 'DRAW',

            time: Date.now(),
            source: 'Manual record'
        };

        state.daily.trades.push(trade);

        if (pnl < 0) {

            state.daily.cooldownUntil = Math.max(
                state.daily.cooldownUntil,
                Date.now() +
                state.settings.cooldownMinutes * 60000
            );
        }

        enforceLimits();

        if (!save()) {
            return {
                success: false,
                reason: 'Record could not be persisted'
            };
        }

        return {
            success: true,
            trade: { ...trade },
            status: status()
        };
    }

    function canScan() {
        return status().allowed;
    }

    function emergencyStop() {
        state.emergency = true;
        save();
        return status();
    }

    function resume() {

        rollover();

        state.emergency = false;
        save();

        return status();
    }

    function lockDay(reason) {

        rollover();

        state.daily.locked = true;

        state.daily.lockReason =
            String(reason || 'Manual daily lock');

        save();

        return status();
    }

    function history() {

        rollover();

        return state.daily.trades
            .slice()
            .reverse()
            .map(t => ({ ...t }));
    }

    rollover();
    save();

    return Object.freeze({
        version: '6.0',
        configure,
        recordTrade,
        stats,
        status,
        canScan,
        emergencyStop,
        resume,
        lockDay,
        history
    });

})();
