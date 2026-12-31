'use strict';

// Holiday layer for the pixel wallpaper. wallpaper.js calls sky(), sea() and
// front() while it draws; this file decides from the visitor's own date whether
// there is something to celebrate. Load it before wallpaper.js.
//
// Preview any holiday with ?season=christmas (see SEASONS for the names), or
// set the clock with ?now=2026-12-31T23:59:50 to watch the countdown end.
(function () {
    const DAY = 86400000;
    const query = new URLSearchParams(window.location.search);
    const fakeNow = Date.parse(query.get('now') || '');
    const clockShift = Number.isNaN(fakeNow) ? 0 : fakeNow - Date.now();
    const clock = () => new Date(Date.now() + clockShift);

    // ---------- dates ----------
    // Easter Sunday (Gregorian calendar, anonymous algorithm).
    function easter(year) {
        const a = year % 19, b = Math.floor(year / 100), c = year % 100;
        const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
        const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const n = h + l - 7 * m + 114;
        return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
    }
    // Whole days between Easter Sunday and the given date.
    const fromEaster = (d) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
        - Date.UTC(d.getFullYear(), easter(d.getFullYear()).getMonth(), easter(d.getFullYear()).getDate())) / DAY);
    // King's Day is 27 April, or the 26th when the 27th is a Sunday.
    const kingsDay = (year) => (new Date(year, 3, 27).getDay() === 0 ? 26 : 27);
    const between = (d, month, from, to) => d.getMonth() === month - 1 && d.getDate() >= from && d.getDate() <= to;

    function newYearText(now) {
        if (now.getMonth() !== 11) return `HAPPY NEW YEAR ${now.getFullYear()}`;
        const left = Math.max(0, Math.ceil((new Date(now.getFullYear() + 1, 0, 1) - now) / 1000));
        const two = (n) => String(n).padStart(2, '0');
        return `${now.getFullYear() + 1} IN ${two(Math.floor(left / 3600))}:${two(Math.floor(left / 60) % 60)}:${two(left % 60)}`;
    }

    // First match wins, so a single day goes above a longer period.
    const SEASONS = {
        newyear: {
            when: (d) => between(d, 12, 31, 31) || between(d, 1, 1, 3),
            text: newYearText, colours: ['#ffd23f', '#ff5d8f', '#4fd1ff', '#7cf29a', '#ffffff'],
            hat: 'party', shape: 'spark', garland: true, parrot: 'Happy New Year! Click anywhere for fireworks.',
        },
        valentine: {
            when: (d) => between(d, 2, 14, 14) || (between(d, 2, 10, 13) && !(fromEaster(d) >= -49 && fromEaster(d) <= -47)),
            text: () => "HAPPY VALENTINE'S DAY", colours: ['#ff4d6d', '#ff8fa3', '#e5446d', '#ffc2d1'],
            shape: 'heart', parrot: 'Love is in the air. So am I.',
        },
        carnival: {
            when: (d) => fromEaster(d) >= -49 && fromEaster(d) <= -47,
            text: () => 'HAPPY CARNIVAL', colours: ['#ffd23f', '#e5446d', '#2ec4c7', '#8f5fe8', '#3fbf5a'],
            hat: 'feathers', shape: 'confetti', garland: true, parrot: 'Finally, everyone dresses like me!',
        },
        easter: {
            when: (d) => fromEaster(d) >= -2 && fromEaster(d) <= 1,
            text: () => 'HAPPY EASTER', colours: ['#ffb3d1', '#ffe08a', '#a5e3c8', '#b9c8ff'],
            hat: 'ears', shape: 'egg', parrot: 'Those eggs are not mine. Squawk!',
        },
        kingsday: {
            when: (d) => between(d, 4, kingsDay(d.getFullYear()), kingsDay(d.getFullYear())),
            text: () => "HAPPY KING'S DAY", colours: ['#ff7a00', '#ffa033', '#e0392b', '#ffffff', '#2f5fd0'],
            hat: 'crown', shape: 'confetti', garland: true, parrot: 'Orange everything! Squawk!',
        },
        halloween: {
            when: (d) => between(d, 10, 25, 31),
            text: () => 'HAPPY HALLOWEEN', colours: ['#ff8c1a', '#8f5fe8', '#7cf29a'],
            hat: 'witch', shape: 'bat', parrot: 'Trick or cracker?',
        },
        christmas: {
            when: (d) => between(d, 12, 18, 27),
            text: () => 'MERRY CHRISTMAS', colours: ['#e0392b', '#3fbf5a', '#ffd23f', '#ffffff'],
            hat: 'santa', shape: 'flake', garland: true, parrot: 'Snow on a tropical beach? I will allow it.',
        },
    };

    const wanted = query.get('season');
    const forced = Object.prototype.hasOwnProperty.call(SEASONS, wanted) ? wanted : null;
    let season = null, name = '', checkedAt = 0;
    function current() {
        const ms = Date.now();
        if (ms - checkedAt >= 1000 || !checkedAt) {
            checkedAt = ms;
            const now = clock();
            name = forced || Object.keys(SEASONS).find((key) => SEASONS[key].when(now)) || '';
            season = SEASONS[name] || null;
        }
        return season;
    }

    // ---------- pixel art ----------
    const SHAPES = {
        spark: ['#'],
        confetti: ['##', '##'],
        heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
        egg: ['.##.', '####', '####', '.##.'],
        bat: ['#.....#', '###.###', '.#####.', '...#...'],
        flake: ['.#.', '###', '.#.'],
    };
    const HATS = {
        party: { rows: ['..y..', '..p..', '.pyp.', '.ypy.'], pal: { y: '#ffd23f', p: '#8f5fe8' } },
        feathers: { rows: ['r.y.b', 'r.y.b', '.ryb.'], pal: { r: '#e5446d', y: '#ffd23f', b: '#2ec4c7' } },
        ears: { rows: ['w..w.', 'w..w.', 'w..w.'], pal: { w: '#ffffff' } },
        crown: { rows: ['o.o.o', 'ooooo'], pal: { o: '#ffb21a' } },
        witch: { rows: ['..k..', '..k..', '.ooo.', 'kkkkk'], pal: { k: '#5b3a8c', o: '#ff8c1a' } },
        santa: { rows: ['w....', 'rrr..', '.rrr.', 'wwwww'], pal: { r: '#e0392b', w: '#ffffff' } },
    };
    const PUMPKIN = { rows: ['...g...', '.ooOoo.', 'okoOoko', 'ooOoOoo', '.okkko.'], pal: { g: '#3d7a4d', o: '#ff8c1a', O: '#d96a10', k: '#3a1d08' } };
    const EGG = ['.ab.', 'abab', 'baba', '.ab.'];
    const BUNNY = { rows: ['......w.w', '......w.w', '......www', '.wwwwwwkw', 'wwwwwwwww', '.wwwwwww.', '.ww...ww.'], pal: { w: '#f7f2ea', k: '#1b1b1b' } };

    // 3 by 5 pixel letters, one string of 15 cells each.
    const FONT = {
        A: '.#.#.#####.##.#', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###', G: '.###..#.##.#.##',
        H: '#.##.#####.##.#', I: '###.#..#..#.###', K: '#.##.###.#.##.#', L: '#..#..#..#..###', M: '#.#####.##.##.#',
        N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.', P: '##.#.###.#..#..', R: '##.#.###.#.##.#', S: '.###...#...###.',
        T: '###.#..#..#..#.', V: '#.##.##.##.#.#.', W: '#.##.##.#####.#', Y: '#.##.#.#..#..#.', "'": '.#..#..........', ':': '....#.....#....',
        0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..#.##..####', 4: '#.##.####..#..#',
        5: '####..###..####', 6: '####..####.####', 7: '###..#..#..#..#', 8: '####.#####.####', 9: '####.####..####',
    };
    const textWidth = (s, size) => s.length * 4 * size - size;
    function text(g, s, x, y, size, colour) {
        for (let i = 0; i < s.length; i++) {
            const cells = FONT[s[i]];
            if (!cells) continue;
            for (let k = 0; k < 15; k++) {
                if (cells[k] === '#') g.rect(g.ctx, x + (i * 4 + (k % 3)) * size, y + Math.floor(k / 3) * size, size, size, colour);
            }
        }
    }
    const mod = (a, n) => ((a % n) + n) % n;
    const mark = (g, shape, x, y, colour) => g.sprite(SHAPES[shape], { '#': colour }, Math.round(x), Math.round(y), false);

    // ---------- scenery ----------
    // Rockets that climb from behind the houses and burst into rings of sparks.
    function fireworks(g, slots) {
        const PERIOD = 44, CLIMB = 11;
        for (let i = 0; i < slots; i++) {
            const clockTick = g.tick + 20 + i * 17;
            const t = clockTick % PERIOD;
            const seed = Math.floor(clockTick / PERIOD) * 7 + i * 31;
            const x = Math.round(g.W * (0.06 + g.rnd(seed) * 0.88));
            // every other rocket stays low, in the strip of sky that is visible at the end of the page
            const y = Math.round(g.H * (i % 2 ? 0.5 + g.rnd(seed + 1) * 0.1 : 0.14 + g.rnd(seed + 1) * 0.36));
            const colour = season.colours[seed % season.colours.length];
            if (t < CLIMB) {
                const from = g.horizon - 12;
                const ry = from + (y - from) * (t / CLIMB);
                g.rect(g.ctx, x, ry, 1, 2, '#fff4c9');
                g.rect(g.ctx, x, ry + 3, 1, 2, '#ffb84d');
                continue;
            }
            const p = (t - CLIMB) / (PERIOD - CLIMB);
            const size = 9 + g.rnd(seed + 2) * 9;
            [1, 0.55].forEach((ring, r) => {
                const sparks = r ? 8 : 14;
                const radius = size * ring * (1 - (1 - p) ** 3);
                for (let k = 0; k < sparks; k++) {
                    if (p > 0.55 && (k + g.tick) % 3 === 0) continue; // twinkle out
                    if (p > 0.8 && (k + g.tick) % 2) continue;
                    const angle = (k / sparks) * Math.PI * 2 + r * 0.3;
                    g.rect(g.ctx, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius + p * p * 7, p < 0.5 ? 2 : 1, p < 0.5 ? 2 : 1, r ? '#fff4c9' : colour);
                }
            });
        }
    }

    // Things that drift down (snow, confetti) or up (hearts).
    function drift(g, shape, count, speed) {
        const span = g.H + 12;
        for (let i = 0; i < count; i++) {
            const travel = mod(g.rnd(i + 200) * span + g.tick * speed * (0.6 + g.rnd(i + 300) * 0.8), span);
            const x = mod(g.rnd(i + 400) * g.W + Math.sin(g.tick / 14 + i) * 4, g.W);
            mark(g, shape, x, travel - 6, season.colours[i % season.colours.length]);
        }
    }
    function snow(g) {
        const flake = g.dark ? '#dbe8f2' : '#ffffff';
        for (let i = 0; i < Math.round(g.W / 3); i++) {
            const y = mod(g.rnd(i + 200) * g.H + g.tick * (0.5 + g.rnd(i + 300) * 0.7), g.H);
            const x = mod(g.rnd(i + 400) * g.W + Math.sin(g.tick / 12 + i) * 3, g.W);
            g.rect(g.ctx, x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2, flake);
        }
    }
    function bats(g) {
        const wings = [SHAPES.bat, ['.......', '.##.##.', '#######', '#..#..#']];
        for (let i = 0; i < 6; i++) {
            const x = mod(g.rnd(i + 80) * g.W + g.tick * (0.7 + i * 0.13), g.W + 20) - 10;
            const y = g.H * (0.12 + g.rnd(i + 90) * 0.42) + Math.sin(g.tick / 6 + i * 2) * 5;
            g.sprite(wings[((g.tick + i) >> 1) & 1], { '#': g.dark ? '#b79be8' : '#3a2752' }, Math.round(x), Math.round(y), false);
        }
    }
    // A string of lights or flags above the rooftops.
    function garland(g) {
        const top = g.horizon - 34, span = 40;
        for (let x = 0; x < g.W; x++) {
            const u = (x % span) / span;
            const y = top + Math.round(4 * u * (1 - u) * 7);
            g.rect(g.ctx, x, y, 1, 1, g.tone('#5b4a3a'));
            if (x % 5 !== 2) continue;
            const n = Math.floor(x / 5);
            const colour = season.colours[n % season.colours.length];
            if (name === 'kingsday' || name === 'carnival') {
                g.rect(g.ctx, x - 1, y + 1, 3, 1, colour);
                g.rect(g.ctx, x, y + 2, 1, 1, colour);
            } else if ((n + (g.tick >> 3)) % 3) {
                g.rect(g.ctx, x, y + 1, 2, 2, colour);
            }
        }
    }

    // The party boat: sails back and forth with the greeting on its sail.
    function boat(g) {
        const words = season.text(clock());
        const size = g.W >= 240 ? 2 : 1;
        const signW = textWidth(words, size) + 6 * size;
        const signH = 9 * size;
        const hullW = signW + 8;
        const room = Math.max(0, g.W - hullW - 12) / 2;
        const x = Math.round(g.W / 2 - hullW / 2 + Math.sin(g.tick / 170) * room);
        const line = Math.round(g.horizon + (g.H - g.horizon) * 0.42) + (g.tick % 24 < 12 ? 0 : 1);
        const signY = line - 5 - 4 - signH;
        const c = g.ctx;

        [4, hullW - 6].forEach((px) => g.rect(c, x + px, signY - 3, 2, signH + 8, g.tone('#6d452c')));
        g.rect(c, x + 3, signY - 1, signW + 2, signH + 2, season.colours[0]);
        g.rect(c, x + 4, signY, signW, signH, g.dark ? '#132838' : '#fffaf0');
        text(g, words, x + 4 + 3 * size, signY + 2 * size, size, g.dark ? '#fff4c9' : '#5b1f3a');
        // hull, narrower towards the waterline
        g.rect(c, x, line - 5, hullW, 2, g.tone('#f7f2ea'));
        g.rect(c, x + 1, line - 3, hullW - 2, 2, g.tone('#d9534a'));
        g.rect(c, x + 3, line - 1, hullW - 6, 2, g.tone('#a83a3a'));
        for (let k = 4; k < hullW - 3; k += 6) {
            const on = (k / 2 + (g.tick >> 2)) % 3 >= 1;
            if (on) g.rect(c, x + k, line - 5, 2, 1, season.colours[(k >> 1) % season.colours.length]);
        }
        const foam = g.dark ? '#7fc4cc' : '#ffffff';
        for (let k = 0; k < hullW; k += 5) g.rect(c, x + k + (g.tick >> 2) % 5, line + 1, 3, 1, foam);
    }

    function dressFlamingos(g, flamingos) {
        const hat = HATS[season.hat];
        flamingos.forEach(({ x, phase, flip, headY }) => {
            if (!hat) return;
            const bob = (g.tick + phase) % 36 < 6 ? 1 : 0;
            g.sprite(hat.rows, hat.pal, flip ? x + 8 : x + 1, headY + bob - hat.rows.length, flip);
        });
        if (name === 'valentine') {
            const middle = Math.round((flamingos[0].x + flamingos[1].x + 14) / 2);
            const beat = g.tick % 12 < 3 ? 1 : 0;
            mark(g, 'heart', middle - 2, flamingos[0].headY - 6 - beat, '#ff4d6d');
        }
    }

    function beach(g) {
        const sand = g.H - 7;
        if (name === 'halloween') {
            [22, 53].forEach((x) => g.sprite(PUMPKIN.rows, PUMPKIN.pal, x, sand + 1, false));
        } else if (name === 'easter') {
            const c = season.colours;
            [[21, 0, 1], [27, 2, 3], [57, 1, 2]].forEach(([x, a, b]) => g.sprite(EGG, { a: c[a], b: c[b] }, x, sand + 2, false));
            const trip = g.tick % 160, back = trip >= 80;
            const x = back ? 60 - (trip - 80) * 0.7 : 4 + trip * 0.7;
            g.sprite(BUNNY.rows, BUNNY.pal, Math.round(x), sand - 1 - (g.tick % 6 < 3 ? 2 : 0), back);
        }
    }

    window.Seasons = {
        greeting: () => (current() ? season.parrot : ''),
        sky(g) {
            if (!current()) return;
            if (season.garland) garland(g);
            if (name === 'newyear') fireworks(g, clock().getMonth() === 11 && !forced ? 3 : 7);
            if (name === 'halloween') bats(g);
        },
        sea(g) {
            if (current()) boat(g);
        },
        front(g, flamingos) {
            if (!current()) return;
            beach(g);
            dressFlamingos(g, flamingos);
            if (name === 'christmas') snow(g);
            if (name === 'valentine') drift(g, 'heart', Math.round(g.W / 14), -0.7);
            if (season.shape === 'confetti') drift(g, 'confetti', Math.round(g.W / 7), 0.9);
        },
    };

    // ---------- click bursts ----------
    // Click or tap an empty spot and the holiday pops out of it. Drawn on its own
    // canvas above the page, which only runs while something is flying.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const PIXEL = 4, STEP_MS = 33, LIMIT = 240;
    let layer = null, pen = null, bits = [], running = false, lastStep = 0;

    function step(now) {
        if (now - lastStep >= STEP_MS) {
            lastStep = now;
            pen.clearRect(0, 0, layer.width, layer.height);
            bits = bits.filter((b) => b.life > 0);
            bits.forEach((b) => {
                b.x += b.vx; b.y += b.vy; b.vx *= 0.95; b.vy = b.vy * 0.95 + b.pull; b.life--;
                if (b.life < 8 && b.life % 2) return;
                pen.fillStyle = b.colour;
                SHAPES[b.shape].forEach((row, r) => {
                    for (let i = 0; i < row.length; i++) if (row[i] === '#') pen.fillRect(Math.round(b.x) + i, Math.round(b.y) + r, 1, 1);
                });
            });
        }
        running = bits.length > 0;
        if (running) window.requestAnimationFrame(step);
        else pen.clearRect(0, 0, layer.width, layer.height);
    }

    function burst(px, py) {
        if (!layer) {
            layer = document.createElement('canvas');
            layer.className = 'season-burst';
            layer.setAttribute('aria-hidden', 'true');
            document.body.append(layer);
            pen = layer.getContext('2d');
        }
        const w = Math.ceil(window.innerWidth / PIXEL), h = Math.ceil(window.innerHeight / PIXEL);
        if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
        const { shape, colours } = season;
        const count = shape === 'spark' ? 34 : shape === 'confetti' ? 24 : 12;
        const half = SHAPES[shape][0].length / 2;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
            const speed = 0.8 + Math.random() * 1.6;
            bits.push({
                x: px / PIXEL - half, y: py / PIXEL - half,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                pull: shape === 'heart' || shape === 'bat' ? -0.04 : 0.05,
                life: 24 + Math.floor(Math.random() * 14), colour: colours[i % colours.length], shape,
            });
        }
        bits = bits.slice(-LIMIT);
        if (!running) { running = true; window.requestAnimationFrame(step); }
    }

    document.addEventListener('click', (event) => {
        if (calm.matches || !current()) return;
        if (event.target.closest('a, button, input, textarea, select, label, summary, pre, [role="button"]')) return;
        if (String(window.getSelection())) return; // selecting text is not a click
        burst(event.clientX, event.clientY);
    });
})();
