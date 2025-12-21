const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const groundY = canvas.height - 70;
const player = {
    x: 120,
    y: groundY,
    width: 46,
    height: 60,
    vy: 0,
    jumping: false,
    ducking: false
};

const state = {
    running: false,
    paused: false,
    speed: 8,
    baseSpeed: 8,
    score: 0,
    hiScore: Number(localStorage.getItem('dino-hi') || 0),
    lastTime: 0,
    spawnTimer: 0,
    powerTimer: 0,
    timeScale: 1,
    dayPhase: 0,
    effects: { shield: 0, slow: 0 }
};

const obstacles = [];
const powerups = [];
const particles = [];
const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: i * 180 + Math.random() * 120,
    y: 40 + Math.random() * 80,
    speed: 10 + Math.random() * 12
}));
const hills = Array.from({ length: 3 }, (_, i) => ({
    x: i * 320,
    y: 40 + i * 8,
    speed: 30 + i * 10,
    height: 80 + i * 20
}));

const ui = {
    score: document.getElementById('score'),
    hiScore: document.getElementById('hiScore'),
    speed: document.getElementById('speed'),
    overlay: document.getElementById('overlay'),
    startBtn: document.getElementById('startBtn'),
    toast: document.getElementById('toast')
};

ui.hiScore.textContent = state.hiScore;
ui.startBtn.addEventListener('click', startGame);

function startGame() {
    obstacles.length = 0;
    powerups.length = 0;
    particles.length = 0;
    state.running = true;
    state.paused = false;
    state.score = 0;
    state.speed = state.baseSpeed;
    state.spawnTimer = 0;
    state.powerTimer = 3;
    state.effects = { shield: 0, slow: 0 };
    state.lastTime = performance.now();
    player.y = groundY;
    player.vy = 0;
    player.jumping = false;
    player.ducking = false;
    hideOverlay();
    loop(state.lastTime);
}

function showOverlay(message) {
    ui.overlay.querySelector('h2').textContent = message;
    ui.overlay.style.display = 'grid';
}

function hideOverlay() {
    ui.overlay.style.display = 'none';
}

function toast(message) {
    ui.toast.textContent = message;
    ui.toast.classList.add('show');
    setTimeout(() => ui.toast.classList.remove('show'), 1200);
}

function loop(now) {
    if (!state.running) return;
    const delta = (now - state.lastTime) / 1000 * (state.timeScale);
    state.lastTime = now;

    if (!state.paused) {
        update(delta);
        draw();
    }
    requestAnimationFrame(loop);
}

function update(dt) {
    const speed = state.speed;
    state.score += dt * Math.floor(speed * 5);
    if (state.score > state.hiScore) {
        state.hiScore = Math.floor(state.score);
        localStorage.setItem('dino-hi', state.hiScore);
    }

    state.speed += dt * 0.35;
    state.dayPhase = (state.dayPhase + dt * 0.08) % 1;

    ui.score.textContent = Math.floor(state.score);
    ui.hiScore.textContent = state.hiScore;
    ui.speed.textContent = speed.toFixed(1);

    handlePlayer(dt);
    spawnEntities(dt);
    moveEntities(dt);
    checkCollisions();
    updateEffects(dt);
}

function handlePlayer(dt) {
    const gravity = 2600;
    player.vy += gravity * dt;
    player.y += player.vy * dt;

    if (player.y >= groundY) {
        player.y = groundY;
        player.vy = 0;
        player.jumping = false;
    }
}

function spawnEntities(dt) {
    state.spawnTimer -= dt;
    state.powerTimer -= dt;

    if (state.spawnTimer <= 0) {
        spawnObstacle();
        state.spawnTimer = Math.max(0.6, 1.4 - state.speed * 0.05) + Math.random() * 0.4;
    }

    if (state.powerTimer <= 0) {
        spawnPower();
        state.powerTimer = 9 + Math.random() * 6;
    }
}

function spawnObstacle() {
    const type = Math.random() > 0.55 ? 'bird' : 'cactus';
    if (type === 'cactus') {
        const scale = 40 + Math.random() * 20;
        obstacles.push({ x: canvas.width + 30, y: groundY, w: scale * 0.65, h: scale, type });
    } else {
        const height = Math.random() > 0.5 ? groundY - 100 : groundY - 160;
        obstacles.push({ x: canvas.width + 50, y: height, w: 48, h: 34, type, flap: Math.random() * Math.PI * 2 });
    }
}

function spawnPower() {
    const type = Math.random() > 0.5 ? 'shield' : 'slow';
    const y = groundY - (type === 'slow' ? 140 : 80);
    powerups.push({ x: canvas.width + 20, y, w: 26, h: 26, type, pulse: 0 });
}

function moveEntities(dt) {
    const effectiveSpeed = state.speed * 120;
    obstacles.forEach(o => {
        o.x -= effectiveSpeed * dt;
        if (o.type === 'bird') {
            o.flap += dt * 12;
            o.y += Math.sin(o.flap * 1.3) * 0.8;
        }
    });
    powerups.forEach(p => {
        p.x -= effectiveSpeed * 0.9 * dt;
        p.pulse += dt * 4;
    });
    clouds.forEach(c => {
        c.x -= c.speed * dt;
        if (c.x < -120) c.x = canvas.width + Math.random() * 80;
    });
    hills.forEach(h => {
        h.x -= h.speed * dt;
        if (h.x < -320) h.x = canvas.width + Math.random() * 120;
    });
    particles.forEach(pt => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
    });

    removeOffscreen(obstacles);
    removeOffscreen(powerups);
    for (let i = particles.length - 1; i >= 0; i--) {
        if (particles[i].life <= 0) particles.splice(i, 1);
    }
}

function removeOffscreen(list) {
    for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].x + list[i].w < -20) list.splice(i, 1);
    }
}

function checkCollisions() {
    for (const obs of obstacles) {
        if (intersects(playerBox(), obs)) {
            if (state.effects.shield > 0) {
                state.effects.shield = 0;
                spawnBurst(obs.x, obs.y - obs.h / 2, '#4fd1c5');
                obstacles.splice(obstacles.indexOf(obs), 1);
                toast('护盾抵挡了伤害');
                break;
            } else {
                return gameOver();
            }
        }
    }

    for (const pw of powerups) {
        if (intersects(playerBox(), pw)) {
            applyPower(pw.type);
            spawnBurst(pw.x, pw.y, pw.type === 'shield' ? '#4fd1c5' : '#9ae6b4');
            powerups.splice(powerups.indexOf(pw), 1);
            break;
        }
    }
}

function playerBox() {
    const height = player.ducking ? player.height * 0.6 : player.height;
    return { x: player.x, y: player.y - height, w: player.width, h: height };
}

function intersects(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y > b.y - b.h && a.y - a.h < b.y;
}

function applyPower(type) {
    if (type === 'shield') {
        state.effects.shield = 6;
        toast('护盾激活');
    } else {
        state.effects.slow = 3.5;
        state.timeScale = 0.6;
        toast('子弹时间！');
    }
}

function updateEffects(dt) {
    if (state.effects.shield > 0) state.effects.shield -= dt;
    if (state.effects.slow > 0) {
        state.effects.slow -= dt;
        if (state.effects.slow <= 0) state.timeScale = 1;
    }
}

function spawnBurst(x, y, color) {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 220,
            vy: (Math.random() - 0.8) * 220,
            life: 0.7 + Math.random() * 0.4,
            color
        });
    }
}

function draw() {
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    const day = state.dayPhase;
    gradient.addColorStop(0, `hsl(${200 + day * 120}, 50%, 16%)`);
    gradient.addColorStop(1, '#0a0d18');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawBackground();
    drawGround();
    drawObstacles();
    drawPowerups();
    drawPlayer();
    drawParticles();
    drawHUD();
}

function drawBackground() {
    ctx.save();
    ctx.globalAlpha = 0.4;
    clouds.forEach(c => {
        ctx.fillStyle = '#b7c4ff';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 38, 18, 0, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();

    hills.forEach(h => {
        ctx.fillStyle = 'rgba(45, 64, 114, 0.6)';
        ctx.beginPath();
        ctx.moveTo(h.x - 80, groundY);
        ctx.quadraticCurveTo(h.x + 80, groundY - h.height, h.x + 240, groundY);
        ctx.lineTo(h.x - 80, groundY);
        ctx.fill();
    });
}

function drawGround() {
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 10);
    ctx.lineTo(canvas.width, groundY + 10);
    ctx.stroke();

    for (let i = 0; i < canvas.width; i += 24) {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.moveTo(i + (state.score % 24), groundY + 12);
        ctx.lineTo(i + 12 + (state.score % 24), groundY + 12);
        ctx.stroke();
    }
}

function drawPlayer() {
    const box = playerBox();
    const pulse = state.effects.shield > 0 ? (1 + Math.sin(performance.now() / 120) * 0.08) : 1;

    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.fillStyle = '#f7fafc';
    ctx.fillRect(0, 0, box.w, box.h);

    ctx.fillStyle = '#111827';
    ctx.fillRect(box.w - 14, 12, 8, 8);

    if (player.ducking) {
        ctx.fillStyle = '#c4d1ff';
        ctx.fillRect(6, box.h - 14, 14, 8);
        ctx.fillRect(28, box.h - 16, 12, 10);
    } else {
        ctx.fillStyle = '#c4d1ff';
        ctx.fillRect(10, box.h - 22, 10, 12);
        ctx.fillRect(26, box.h - 20, 10, 12);
    }

    if (state.effects.shield > 0) {
        ctx.strokeStyle = `rgba(79,209,197,0.7)`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(box.w / 2, box.h / 2, box.w * 0.6 * pulse, box.h * 0.65 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

function drawObstacles() {
    obstacles.forEach(o => {
        if (o.type === 'cactus') {
            ctx.fillStyle = '#8ef7a9';
            ctx.fillRect(o.x, o.y - o.h, o.w, o.h);
            ctx.fillStyle = '#0f5132';
            ctx.fillRect(o.x + o.w * 0.4, o.y - o.h * 0.9, 6, o.h * 0.4);
        } else {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.ellipse(o.x + o.w / 2, o.y - o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(o.x + o.w - 18, o.y - o.h + 8, 6, 6);
        }
    });
}

function drawPowerups() {
    powerups.forEach(p => {
        const glow = p.type === 'shield' ? '#4fd1c5' : '#9ae6b4';
        const base = p.type === 'shield' ? '#1f8a70' : '#3b7f47';
        const scale = 1 + Math.sin(p.pulse * 2) * 0.06;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(scale, scale);
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 6);
        ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
    });
}

function drawParticles() {
    particles.forEach(pt => {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(pt.life, 0);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });
}

function drawHUD() {
    if (state.paused) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#fff';
        ctx.font = '28px Inter';
        ctx.textAlign = 'center';
        ctx.fillText('已暂停 - 按 P 继续', canvas.width / 2, canvas.height / 2);
    }
}

function gameOver() {
    state.running = false;
    showOverlay('游戏结束，按空格/↑ 重新开局');
    toast('碰撞！再接再厉');
}

function jump() {
    if (!state.running || state.paused) return;
    if (!player.jumping) {
        player.vy = -980;
        player.jumping = true;
        player.ducking = false;
    }
}

function duck(isDown) {
    if (!state.running || state.paused) return;
    player.ducking = isDown;
}

function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    if (!state.paused) state.lastTime = performance.now();
    toast(state.paused ? '已暂停' : '继续冲刺');
}

window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp'].includes(e.code)) { e.preventDefault(); jump(); if (!state.running) startGame(); }
    if (e.code === 'ArrowDown') duck(true);
    if (e.code === 'KeyP') togglePause();
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown') duck(false);
});

showOverlay('按空格/↑ 开始');
draw();
