
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelDisplay = document.getElementById("levelDisplay");
const supplyDisplay = document.getElementById("supplyDisplay");
const timeDisplay = document.getElementById("timeDisplay");

const W = canvas.width;
const H = canvas.height;

let gameState = "menu";
let level = 1;
let selectedRotor = 0;

let supply = 100;
let timeLeft = 90;
let lastTime = 0;
let supplyBalance = 50;

let rotors = [];
let towers = [];
let shards = [];
let chuteOutput = [0, 0];

let windSpeed = [0, 0];
let totalDelivered = 0;
let hitCooldown = 0;

const targetSpeed = 50;
const requiredDelivery = 250;
const requiredBalance = 45;

function createLevel() {
    supply = 100;
    timeLeft = level === 1 ? 90 : 110;
    supplyBalance = 50;
    totalDelivered = 0;
    chuteOutput = [0, 0];
    selectedRotor = 0;
    hitCooldown = 0;

    rotors = [
        {
            x: 280,
            y: 260,
            angle: 0,
            baseWind: 50,
            tower: 0
        },
        {
            x: 680,
            y: 260,
            angle: 0,
            baseWind: 50,
            tower: 1
        }
    ];

    towers = [
        { x: 280, y: 160, speed: 0 },
        { x: 680, y: 160, speed: 0 }
    ];

    shards = [];

    if (level === 2) {
        shards = [
            { x: 450, y: 230, vx: 90, vy: 55, radius: 19 },
            { x: 510, y: 390, vx: -80, vy: 70, radius: 22 },
            { x: 780, y: 310, vx: 65, vy: -75, radius: 17 }
        ];
    }

    updateWind();
    updateHUD();
}

function startGame() {
    level = 1;
    gameState = "playing";
    createLevel();
}

function restartGame() {
    startGame();
}

function updateHUD() {
    levelDisplay.textContent = level;
    supplyDisplay.textContent = Math.max(0, Math.round(supply));
    timeDisplay.textContent = Math.max(0, Math.ceil(timeLeft));
}

function updateWind() {
    rotors.forEach((rotor, i) => {
        const angleRadians = rotor.angle * Math.PI / 180;

        // Angle changes the effective wind capture.
        let speed = rotor.baseWind + Math.sin(angleRadians) * 35;

        // Level 2 has a slightly more challenging wind pattern.
        if (level === 2) {
            speed += i === 0 ? 5 : -5;
        }

        windSpeed[i] = Math.max(0, Math.min(100, speed));
        towers[i].speed = windSpeed[i];
    });
}

function adjustRotor(direction) {
    if (gameState !== "playing") return;

    const rotor = rotors[selectedRotor];

    rotor.angle += direction * 5;
    rotor.angle = Math.max(-90, Math.min(90, rotor.angle));

    updateWind();
}

function balanceSupply() {
    if (gameState !== "playing") return;

    // Each press shifts the supply split by 5%.
    supplyBalance = Math.max(
        0,
        Math.min(100, supplyBalance + 5)
    );
}

function calculateDelivery(delta) {
    const leftEfficiency = Math.max(0, windSpeed[0] / 100);
    const rightEfficiency = Math.max(0, windSpeed[1] / 100);

    const leftShare = supplyBalance / 100;
    const rightShare = 1 - leftShare;

    const throughput = 22;

    const leftDelivered = throughput * leftEfficiency * leftShare * delta;
    const rightDelivered = throughput * rightEfficiency * rightShare * delta;

    chuteOutput[0] += leftDelivered;
    chuteOutput[1] += rightDelivered;

    totalDelivered += leftDelivered + rightDelivered;

    supply -= (leftDelivered + rightDelivered) * 0.045;

    supply = Math.max(0, supply);
}

function updateShards(delta) {
    shards.forEach(shard => {
        shard.x += shard.vx * delta;
        shard.y += shard.vy * delta;

        if (shard.x < 100 || shard.x > W - 100) {
            shard.vx *= -1;
        }

        if (shard.y < 100 || shard.y > H - 100) {
            shard.vy *= -1;
        }
    });

    hitCooldown = Math.max(0, hitCooldown - delta);

    if (hitCooldown > 0) return;

    rotors.forEach((rotor, i) => {
        shards.forEach(shard => {
            const dx = rotor.x - shard.x;
            const dy = rotor.y - shard.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < shard.radius + 28) {
                // Collision reduces available supply.
                supply = Math.max(0, supply - 8);
                rotor.angle = Math.max(-90, Math.min(90, rotor.angle + 10));
                hitCooldown = 1.2;
                updateWind();
            }
        });
    });
}

function update(delta) {
    if (gameState !== "playing") return;

    timeLeft -= delta;

    updateWind();
    calculateDelivery(delta);

    if (level === 2) {
        updateShards(delta);
    }

    // Both gauges must be close to the target.
    const gaugesBalanced =
        Math.abs(windSpeed[0] - targetSpeed) <= 5 &&
        Math.abs(windSpeed[1] - targetSpeed) <= 5;

    // Both output chutes must receive a reasonable share.
    const outputsBalanced =
        chuteOutput[0] > 0 &&
        chuteOutput[1] > 0 &&
        Math.min(chuteOutput[0], chuteOutput[1]) /
        Math.max(chuteOutput[0], chuteOutput[1]) >= 0.75;

    if (
        totalDelivered >= requiredDelivery &&
        gaugesBalanced &&
        outputsBalanced
    ) {
        if (level === 1) {
            gameState = "levelComplete";
        } else {
            gameState = "won";
        }
    }

    if (timeLeft <= 0 || supply <= 0) {
        gameState = "lost";
    }

    updateHUD();
}

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#24163d");
    gradient.addColorStop(1, "#090a1b");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Crystalline geode walls.
    for (let i = 0; i < 18; i++) {
        const x = (i * 97) % W;
        const y = (i * 73) % H;

        ctx.fillStyle = i % 2 === 0
            ? "rgba(155, 94, 220, 0.14)"
            : "rgba(77, 184, 210, 0.13)";

        ctx.beginPath();
        ctx.moveTo(x, y - 45);
        ctx.lineTo(x + 28, y);
        ctx.lineTo(x, y + 45);
        ctx.lineTo(x - 28, y);
        ctx.closePath();
        ctx.fill();
    }

    // Floor.
    ctx.fillStyle = "#171027";
    ctx.fillRect(0, 490, W, 110);
}

function drawTower(tower, index) {
    ctx.save();

    ctx.fillStyle = "#44325f";
    ctx.fillRect(tower.x - 25, tower.y, 50, 150);

    ctx.fillStyle = "#9c72cf";
    ctx.fillRect(tower.x - 7, tower.y + 10, 14, 130);

    // Gauge.
    ctx.strokeStyle = "#e4d1ff";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(tower.x, tower.y, 42, Math.PI, 0);
    ctx.stroke();

    const percentage = windSpeed[index] / 100;
    const needleAngle = Math.PI + percentage * Math.PI;

    ctx.strokeStyle = "#ffca71";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tower.x, tower.y);
    ctx.lineTo(
        tower.x + Math.cos(needleAngle) * 33,
        tower.y + Math.sin(needleAngle) * 33
    );
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
        `${Math.round(windSpeed[index])} km/h`,
        tower.x,
        tower.y - 55
    );

    ctx.fillStyle = "#d7b7ff";
    ctx.font = "13px Arial";
    ctx.fillText(`TOWER ${index + 1}`, tower.x, tower.y + 170);

    ctx.restore();
}

function drawRotor(rotor, index) {
    const cx = rotor.x;
    const cy = rotor.y;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotor.angle * Math.PI / 180);

    // Rotor center.
    ctx.fillStyle = "#e4caff";
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    // Four cups.
    for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);

        ctx.fillStyle = "#68d8db";
        ctx.beginPath();
        ctx.ellipse(0, -36, 13, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#c6ffff";
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    ctx.restore();

    // Selection ring.
    if (selectedRotor === index && gameState === "playing") {
        ctx.strokeStyle = "#ffe28a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 62, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`ROTOR ${index + 1}`, cx, cy + 76);

    ctx.fillStyle = "#d6b6ff";
    ctx.fillText(`${rotor.angle}°`, cx, cy + 94);
}

function drawChutes() {
    // Left output chute.
    ctx.fillStyle = "#563a76";
    ctx.fillRect(110, 475, 250, 30);

    ctx.fillStyle = "#a96fff";
    ctx.fillRect(110, 475, Math.min(250, chuteOutput[0]), 30);

    // Right output chute.
    ctx.fillStyle = "#563a76";
    ctx.fillRect(600, 475, 250, 30);

    ctx.fillStyle = "#53d8c8";
    ctx.fillRect(600, 475, Math.min(250, chuteOutput[1]), 30);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        `CHUTE A: ${Math.floor(chuteOutput[0])}`,
        235,
        465
    );

    ctx.fillText(
        `CHUTE B: ${Math.floor(chuteOutput[1])}`,
        725,
        465
    );
}

function drawShards() {
    shards.forEach(shard => {
        ctx.save();
        ctx.translate(shard.x, shard.y);

        ctx.fillStyle = "#ff557c";
        ctx.shadowColor = "#ff2266";
        ctx.shadowBlur = 20;

        ctx.beginPath();
        ctx.moveTo(0, -shard.radius);
        ctx.lineTo(shard.radius * 0.7, 0);
        ctx.lineTo(0, shard.radius);
        ctx.lineTo(-shard.radius * 0.7, 0);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    });
}

function drawHUD() {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "left";

    ctx.fillText(`SUPPLY: ${Math.round(supply)}%`, 25, 35);
    ctx.fillText(`TIME: ${Math.ceil(timeLeft)}s`, 25, 60);
    ctx.fillText(`DELIVERED: ${Math.floor(totalDelivered)}/${requiredDelivery}`, 25, 85);

    ctx.fillText(
        `SPLIT: ${supplyBalance}% / ${100 - supplyBalance}%`,
        700,
        35
    );

    // Supply bar.
    ctx.fillStyle = "#39244d";
    ctx.fillRect(25, 100, 190, 14);

    ctx.fillStyle = "#a76aff";
    ctx.fillRect(25, 100, 190 * supply / 100, 14);

    // Balance control bar.
    ctx.fillStyle = "#39244d";
    ctx.fillRect(700, 55, 190, 14);

    ctx.fillStyle = "#68d8db";
    ctx.fillRect(700, 55, 190 * supplyBalance / 100, 14);

    ctx.fillStyle = "#c8b5e2";
    ctx.font = "13px Arial";
    ctx.fillText("Target gauge: 50 km/h on both towers", 350, 35);
}

function drawGame() {
    drawBackground();

    towers.forEach(drawTower);

    drawChutes();

    rotors.forEach(drawRotor);

    if (level === 2) {
        drawShards();
    }

    drawHUD();
}

function drawOverlay(title, subtitle, color = "#d7adff") {
    ctx.fillStyle = "rgba(5, 3, 15, 0.88)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";

    ctx.fillStyle = color;
    ctx.font = "bold 44px Arial";
    ctx.fillText(title, W / 2, H / 2 - 35);

    ctx.fillStyle = "#ffffff";
    ctx.font = "19px Arial";
    ctx.fillText(subtitle, W / 2, H / 2 + 15);
}

function draw() {
    drawGame();

    if (gameState === "menu") {
        drawOverlay(
            "GEODE ANEMOMETER",
            "Press ENTER to begin your crystal wind mission"
        );
    }

    if (gameState === "levelComplete") {
        drawOverlay(
            "LEVEL 1 COMPLETE!",
            "Press ENTER to enter the crystal shard finale",
            "#70e6d3"
        );
    }

    if (gameState === "won") {
        drawOverlay(
            "MISSION SUCCESS!",
            "Both towers balanced. Press ENTER to play again",
            "#70e6d3"
        );
    }

    if (gameState === "lost") {
        drawOverlay(
            "SYSTEM FAILURE!",
            "Supply depleted or time expired. Press ENTER to retry",
            "#ff6d87"
        );
    }
}

function gameLoop(timestamp) {
    const delta = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
    lastTime = timestamp;

    update(delta);
    draw();

    requestAnimationFrame(gameLoop);
}

// Keyboard input.
document.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();

    if (key === "enter") {
        e.preventDefault();

        if (gameState === "menu") {
            startGame();
        } else if (gameState === "levelComplete") {
            level = 2;
            gameState = "playing";
            createLevel();
        } else if (gameState === "won" || gameState === "lost") {
            restartGame();
        }

        return;
    }

    if (key === "r") {
        restartGame();
        return;
    }

    if (gameState !== "playing") return;

    if (key === "a" || key === "arrowleft") {
        adjustRotor(-1);
    }

    if (key === "d" || key === "arrowright") {
        adjustRotor(1);
    }

    if (key === " ") {
        e.preventDefault();
        balanceSupply();
    }
});

// Mouse selection.
canvas.addEventListener("click", e => {
    if (gameState !== "playing") return;

    const rect = canvas.getBoundingClientRect();

    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);

    rotors.forEach((rotor, index) => {
        const dx = x - rotor.x;
        const dy = y - rotor.y;

        if (Math.sqrt(dx * dx + dy * dy) < 65) {
            selectedRotor = index;
        }
    });
});

// Start.
createLevel();
gameState = "menu";
requestAnimationFrame(gameLoop);
