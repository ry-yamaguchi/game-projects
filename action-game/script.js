const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Game Dimensions
const canvasWidth = 800;
const canvasHeight = 450;
canvas.width = canvasWidth;
canvas.height = canvasHeight;

// Game State
let lastTime = 0;

// Input State
const keys = {
    ArrowLeft: false,
    ArrowRight: false,
    ArrowUp: false,
    Space: false
};
let mouseX = null;
let mouseY = null;

// Listeners
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') keys.Space = true;
    if (e.key === 'ArrowLeft') keys.ArrowLeft = true;
    if (e.key === 'ArrowRight') keys.ArrowRight = true;
    if (e.key === 'ArrowUp') keys.ArrowUp = true;
    
    // Prevent scrolling
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || 
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
    }
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') keys.Space = false;
    if (e.key === 'ArrowLeft') keys.ArrowLeft = false;
    if (e.key === 'ArrowRight') keys.ArrowRight = false;
    if (e.key === 'ArrowUp') keys.ArrowUp = false;
});

// Mouse Tracking
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    // Scale mapping in case canvas CSS size differs from internal resolution
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouseX = (e.clientX - rect.left) * scaleX;
    mouseY = (e.clientY - rect.top) * scaleY;
});

canvas.addEventListener('mouseleave', () => {
    mouseX = null; // stop tracking if mouse leaves canvas
    mouseY = null;
});

canvas.addEventListener('mousedown', () => {
    if (!isAttacking) {
        isAttacking = true;
        attackTimer = ATTACK_DURATION;
        player.hasHitThisSwing = false;
    }
});

// Physics Constants
const GRAVITY = 0.5; // Acceleration downwards
const FRICTION = 0.8; // Slows down x velocity when keys released
const JUMP_FORCE = -17; // Doubled jump force
const MOVE_SPEED = 0.5; // Acceleration horizontally
const MAX_SPEED_X = 5;

// Player Entity
const player = {
    x: 50,
    y: 50,
    width: 32,
    height: 32,
    vx: 0, // velocity x
    vy: 0, // velocity y
    color: '#ff5722',
    isGrounded: false,
    recoilTimer: 0 // Prevents mouse tracking from cancelling recoil
};

// Simple Floor
const floorY = canvasHeight - 50;

// Boss Entity
const boss = {
    x: 600,
    y: floorY - 100,
    width: 100,
    height: 100,
    hp: 10,
    maxHp: 10,
    color: '#9C27B0'
};

// Attack State
let isAttacking = false;
let attackTimer = 0;
const ATTACK_DURATION = 15; // frames of attack animation
let lastHitTime = 0; // simple cooldown so one swing = one hit

function update(deltaTime) {
    if (player.recoilTimer > 0) {
        player.recoilTimer--;
    }

    // 1. Horizontal Movement
    let movingWithKeyboard = false;
    if (keys.ArrowLeft) {
        player.vx -= MOVE_SPEED;
        movingWithKeyboard = true;
    }
    if (keys.ArrowRight) {
        player.vx += MOVE_SPEED;
        movingWithKeyboard = true;
    }

    // If mouse is on canvas and no left/right keys are pressed, move towards mouse X
    // ONLY apply this automatic walk if the player is grounded and not in recoil
    if (mouseX !== null && !movingWithKeyboard && player.isGrounded && player.recoilTimer <= 0) {
        const playerCenter = player.x + player.width / 2;
        const diff = mouseX - playerCenter;
        
        // Deadzone to stop jittering when right on top of mouse
        if (Math.abs(diff) > MAX_SPEED_X) {
            player.vx += Math.sign(diff) * MOVE_SPEED;
        } else {
            // Snap to mouse gracefully if close
            player.vx = diff * 0.2; 
        }
    }

    // Apply Friction and speed limits
    // In air or during recoil, friction is slightly less to allow flying backward
    let currentFriction = (!player.isGrounded || player.recoilTimer > 0) ? 0.95 : FRICTION;
    player.vx *= currentFriction;
    
    // Clamp velocity
    let currentMaxSpeed = (player.recoilTimer > 0) ? 30 : MAX_SPEED_X;
    if (player.vx > currentMaxSpeed) player.vx = currentMaxSpeed;
    if (player.vx < -currentMaxSpeed) player.vx = -currentMaxSpeed;

    // Small cutoff so it completely stops
    if (Math.abs(player.vx) < 0.1) player.vx = 0;
    
    player.x += player.vx;

    // Boundary check X
    if (player.x < 0) {
        player.x = 0;
        player.vx = 0;
    }
    if (player.x + player.width > canvasWidth) {
        player.x = canvasWidth - player.width;
        player.vx = 0;
    }

    // 2. Vertical Movement & Gravity
    player.vy += GRAVITY;
    player.y += player.vy;

    // 3. Simple Collision (Hitting the floor)
    if (player.y + player.height >= floorY) {
        player.y = floorY - player.height;
        player.vy = 0;
        player.isGrounded = true;
    } else {
        player.isGrounded = false;
    }

    // 4. Jumping
    if ((keys.ArrowUp || keys.Space) && player.isGrounded) {
        player.vy = JUMP_FORCE;
        player.isGrounded = false;
    }

    // 5. Boss Collision & Attacking Logic
    if (isAttacking) {
        attackTimer--;
        
        // Define sword hitbox (simplified as a point extending from the player)
        let swordReach = 45;
        let cx = player.x + player.width / 2;
        let cy = player.y + 14; 
        
        let swordTargetX = cx;
        let swordTargetY = cy;

        if (mouseX !== null && mouseY !== null) {
            let angle = Math.atan2(mouseY - cy, mouseX - cx);
            swordTargetX += Math.cos(angle) * swordReach;
            swordTargetY += Math.sin(angle) * swordReach;
        } else {
            let defaultAngle = player.vx < 0 ? Math.PI : 0;
            swordTargetX += Math.cos(defaultAngle) * swordReach;
        }

        // Check if sword tip is inside boss box
        if (boss.hp > 0 && !player.hasHitThisSwing && attackTimer > 0 && attackTimer < ATTACK_DURATION) {
            if (swordTargetX >= boss.x && swordTargetX <= boss.x + boss.width &&
                swordTargetY >= boss.y && swordTargetY <= boss.y + boss.height) {
                
                // Hit the boss!
                boss.hp -= 1;
                player.hasHitThisSwing = true; // Prevent hitting multiple times in one swing
                
                // Massive Recoil Knockback
                // Knockback direction is opposite of the sword's angle
                let recoilAngle = Math.atan2(cy - swordTargetY, cx - swordTargetX);
                
                // Apply impulse velocity safely
                let bounceVx = Math.cos(recoilAngle) * 20;
                let bounceVy = Math.sin(recoilAngle) * 15;

                // Make sure the recoil isn't NaN or massive
                if (!isNaN(bounceVx)) player.vx = bounceVx;
                if (!isNaN(bounceVy)) player.vy = bounceVy;

                // Ensure an upward component if hitting straight on to make it dramatic
                if (player.vy > -5) player.vy = -12;

                player.isGrounded = false;
                player.recoilTimer = 20; // 20 frames of being uncontrollable by mouse tracking
            }
        }

        if (attackTimer <= 0) {
            isAttacking = false;
        }
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Background Sky
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Simple Environment (Some clouds)
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(100, 100, 30, 0, Math.PI * 2);
    ctx.arc(140, 100, 40, 0, Math.PI * 2);
    ctx.arc(180, 100, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(600, 150, 30, 0, Math.PI * 2);
    ctx.arc(630, 130, 40, 0, Math.PI * 2);
    ctx.arc(660, 150, 30, 0, Math.PI * 2);
    ctx.fill();

    // Draw Floor
    ctx.fillStyle = '#4CAF50'; // Grass
    ctx.fillRect(0, floorY, canvasWidth, canvasHeight - floorY);
    ctx.fillStyle = '#795548'; // Dirt
    ctx.fillRect(0, floorY + 10, canvasWidth, canvasHeight - floorY - 10);

    // Draw Player as a Stick Figure
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    
    const cx = player.x + player.width / 2; // center x
    const cy = player.y; // top
    
    // Head
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 6, 0, Math.PI * 2);
    ctx.stroke();
    
    // Eyes looking direction
    const eyeOffsetX = player.vx > 0.5 ? 2 : (player.vx < -0.5 ? -2 : 0);
    ctx.fillStyle = '#333';
    ctx.beginPath();
    ctx.arc(cx - 2 + eyeOffsetX, cy + 5, 1, 0, Math.PI * 2);
    ctx.arc(cx + 2 + eyeOffsetX, cy + 5, 1, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.lineTo(cx, cy + 22);
    ctx.stroke();

    // Arms & Sword Logic
    let armSwing = (Math.abs(player.vx) > 0.1) ? Math.sin(Date.now() / 150) * 8 : 0;
    
    // Left arm (back arm, swinging normally)
    ctx.beginPath();
    ctx.moveTo(cx, cy + 14);
    ctx.lineTo(cx - 8 + armSwing, cy + 20);
    ctx.stroke();

    // Right arm (front arm holding sword)
    // If mouse is present, point arm towards mouse
    let handX = cx + 8 - armSwing;
    let handY = cy + 20;
    let swordAngle = 0;
    let hasTarget = false;

    if (mouseX !== null && mouseY !== null) {
        // Calculate angle from shoulder (cx, cy+14) to mouse
        swordAngle = Math.atan2(mouseY - (cy + 14), mouseX - cx);
        // Extend hand towards that angle
        handX = cx + Math.cos(swordAngle) * 12;
        handY = cy + 14 + Math.sin(swordAngle) * 12;
        hasTarget = true;
    }

    // Draw Right Arm & Sword
    ctx.beginPath();
    ctx.moveTo(cx, cy + 14);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Draw Sword
    if (hasTarget || true) {
        if (!hasTarget) {
            // Default sword pointing slightly down/forward
            swordAngle = player.vx < 0 ? Math.PI * 0.75 : Math.PI * 0.25;
        }

        // If attacking, add an angular offset animation to the sword swing
        if (isAttacking) {
            let swingProgress = 1 - (attackTimer / ATTACK_DURATION);
            // Swing from -45 deg to + 45 deg relative to target
            // Depending on which way we face, the swing direction might differ for style, but simple rotation is fine.
            let swingArc = Math.PI * 0.8; 
            swordAngle -= (swingArc / 2) - (swingProgress * swingArc);
        }

        ctx.save();
        ctx.translate(handX, handY);
        ctx.rotate(swordAngle);
        
        // Sword Handle
        ctx.strokeStyle = '#8B4513'; // brown
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        
        // Sword Crossguard
        ctx.strokeStyle = '#DAA520'; // gold
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(8, -5);
        ctx.lineTo(8, 5);
        ctx.stroke();

        // Sword Blade
        ctx.strokeStyle = '#C0C0C0'; // silver
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(hasTarget && isAttacking ? 35 : 28); // extend slightly during attack
        ctx.stroke();
        
        ctx.restore();
    }

    // Legs (walking animation based on velocity)
    let legSwing = (Math.abs(player.vx) > 0.1 && player.isGrounded) ? Math.sin(Date.now() / 100) * 10 : (player.isGrounded ? 0 : 6);
    // If not grounded, spread legs slightly.
    
    ctx.beginPath();
    // left leg
    ctx.moveTo(cx, cy + 22);
    ctx.lineTo(cx - 6 - legSwing, cy + 32);
    // right leg
    ctx.moveTo(cx, cy + 22);
    ctx.lineTo(cx + 6 + legSwing, cy + 32);
    ctx.stroke();

    // -------------------------
    // Draw Boss
    // -------------------------
    if (boss.hp > 0) {
        // Draw Boss Body
        ctx.fillStyle = boss.color;
        ctx.fillRect(boss.x, boss.y, boss.width, boss.height);

        // Draw Boss Eyes (Angry!)
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.moveTo(boss.x + 20, boss.y + 20);
        ctx.lineTo(boss.x + 40, boss.y + 35);
        ctx.lineTo(boss.x + 25, boss.y + 45);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(boss.x + 80, boss.y + 20);
        ctx.lineTo(boss.x + 60, boss.y + 35);
        ctx.lineTo(boss.x + 75, boss.y + 45);
        ctx.fill();

        // Draw HP Bar
        const barWidth = 100;
        const barHeight = 10;
        const hpPercent = boss.hp / boss.maxHp;
        
        ctx.fillStyle = 'red';
        ctx.fillRect(boss.x + boss.width/2 - barWidth/2, boss.y - 20, barWidth, barHeight);
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(boss.x + boss.width/2 - barWidth/2, boss.y - 20, barWidth * hpPercent, barHeight);
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 1;
        ctx.strokeRect(boss.x + boss.width/2 - barWidth/2, boss.y - 20, barWidth, barHeight);
    } else {
        // Boss Defeated
        ctx.fillStyle = 'white';
        ctx.font = '30px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText("BOSS DEFEATED!", canvas.width / 2, canvas.height / 2);
    }
}

// Main Game Loop
function gameLoop(timestamp) {
    let deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    update(deltaTime);
    draw();

    requestAnimationFrame(gameLoop);
}

// Start game
requestAnimationFrame(gameLoop);
