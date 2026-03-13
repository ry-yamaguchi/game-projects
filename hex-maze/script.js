const canvas = document.getElementById('maze-canvas');
const ctx = canvas.getContext('2d');
const restartBtn = document.getElementById('restart-btn');
const playAgainBtn = document.getElementById('play-again-btn');
const winOverlay = document.getElementById('win-overlay');

// Canvas dimensions
const canvasWidth = 600;
const canvasHeight = 500;
canvas.width = canvasWidth;
canvas.height = canvasHeight;

// Hexagon settings
let grid = [];
let current;
let stack = [];
let isPlaying = false;
let playerCell;
let goalCell;

// Simplified Hexagon Cell Class using Odd-R (horizontal) offset coordinates
class HexCell {
    constructor(c, r) {
        this.c = c; // column (x)
        this.r = r; // row (y)
        // Walls corresponding to neighbors: 
        // 0: TopLeft, 1: TopRight, 2: Right, 3: BottomRight, 4: BottomLeft, 5: Left
        this.walls = [true, true, true, true, true, true];
        this.visited = false;
        
        // Pixel coordinates for the center
        // Pointy-top hex math
        const width = Math.sqrt(3) * window.r;
        const height = 2 * window.r;
        this.x = (this.c + (this.r % 2 === 1 ? 0.5 : 0)) * width + width;
        this.y = this.r * height * 0.75 + height;
        this.w = width;
        this.h = height;
    }

    getNeighbors() {
        let neighbors = [];
        
        // Odd-r neighbor deltas (Pointy top)
        // [dc, dr] mapped exactly to: 
        // 0: TL, 1: TR, 2: R, 3: BR, 4: BL, 5: L
        const directionsList = [
            // Even row (r%2 == 0)
            [
                [-1, -1], [0, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]
            ],
            // Odd row (r%2 == 1)
            [
                [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 0]
            ]
        ];

        const parity = this.r % 2;
        const deltas = directionsList[parity];

        for (let i = 0; i < deltas.length; i++) {
            const dc = deltas[i][0];
            const dr = deltas[i][1];
            const nc = this.c + dc;
            const nr = this.r + dr;

            if (nc >= 0 && nc < window.cols && nr >= 0 && nr < window.rows) {
                neighbors.push({ cell: grid[nr][nc], dir: i });
            }
        }
        return neighbors;
    }

    getUnvisitedNeighbors() {
        let unvisited = [];
        let neighbors = this.getNeighbors();
        for (let n of neighbors) {
            if (!n.cell.visited) {
                unvisited.push(n);
            }
        }
        return unvisited.length > 0 ? unvisited : null;
    }

    draw() {
        const x = this.x;
        const y = this.y;
        const R = window.r; // hex radius
        
        // 6 corners of the pointy topped hex
        // In pointy-top, angles are multiples of 60 degrees starting at 30 degrees.
        // corners:
        // i=0 (-30 deg) -> BottomRight corner to Bottom corner
        // Wait, standard pointy top corners:
        // 0: Top (270 or -90 deg)
        // 1: TopRight (330 or -30 deg)
        // 2: BottomRight (30 or 390 deg)
        // 3: Bottom (90 deg)
        // 4: BottomLeft (150 deg)
        // 5: TopLeft (210 deg)
        const corners = [];
        for (let i = 0; i < 6; i++) {
            // angle_deg: -90, -30, 30, 90, 150, 210
            const angle_deg = 60 * i - 90;
            const angle_rad = Math.PI / 180 * angle_deg;
            corners.push({
                x: x + R * Math.cos(angle_rad),
                y: y + R * Math.sin(angle_rad)
            });
        }

        ctx.strokeStyle = '#8d6e63';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';

        // Draw walls
        // Neighbors are: 
        // 0: TopLeft, 1: TopRight, 2: Right, 3: BottomRight, 4: BottomLeft, 5: Left
        
        // Which corners correspond to which neighbor boundary?
        // - TopLeft neighbor (0) boundary is between TopLeft corner (5) and Top corner (0).
        // - TopRight neighbor (1) boundary is between Top corner (0) and TopRight corner (1).
        // - Right neighbor (2) boundary is between TopRight corner (1) and BottomRight corner (2).
        // - BottomRight neighbor (3) boundary is between BottomRight corner (2) and Bottom corner (3).
        // - BottomLeft neighbor (4) boundary is between Bottom corner (3) and BottomLeft corner (4).
        // - Left neighbor (5) boundary is between BottomLeft corner (4) and TopLeft corner (5).
        
        const wallToCorners = [
            [5, 0], // 0: TopLeft
            [0, 1], // 1: TopRight
            [1, 2], // 2: Right
            [2, 3], // 3: BottomRight
            [3, 4], // 4: BottomLeft
            [4, 5]  // 5: Left
        ];

        for (let i = 0; i < 6; i++) {
            if (this.walls[i]) {
                const c1 = corners[wallToCorners[i][0]];
                const c2 = corners[wallToCorners[i][1]];
                ctx.beginPath();
                ctx.moveTo(c1.x, c1.y);
                ctx.lineTo(c2.x, c2.y);
                ctx.stroke();
            }
        }
    }
}

function removeWalls(a, b, dir) {
    // dir is the direction from a to b (0: TL, 1: TR, 2: R, 3: BR, 4: BL, 5: L)
    const oppositeDir = (dir + 3) % 6;
    a.walls[dir] = false;
    b.walls[oppositeDir] = false;
}

function setupGrid() {
    grid = [];
    window.r = 22; 
    const width = Math.sqrt(3) * window.r;
    const height = 2 * window.r;
    // ensure columns fit symmetrically
    window.cols = Math.floor(canvasWidth / width) - 1;
    window.rows = Math.floor(canvasHeight / (height * 0.75)) - 1;

    for (let r = 0; r < window.rows; r++) {
        let rowArray = [];
        for (let c = 0; c < window.cols; c++) {
            rowArray.push(new HexCell(c, r));
        }
        grid.push(rowArray);
    }
    
    current = grid[0][0];
    current.visited = true;
    stack = [current];
    playerCell = grid[0][0];
    goalCell = grid[window.rows - 1][window.cols - 1];
    isPlaying = false;
}

// Recursive backtracker
function generateMazeIterative() {
    while (stack.length > 0) {
        current = stack[stack.length - 1];
        let unvisited = current.getUnvisitedNeighbors();

        if (unvisited) {
            let next = unvisited[Math.floor(Math.random() * unvisited.length)];
            removeWalls(current, next.cell, next.dir);
            next.cell.visited = true;
            stack.push(next.cell);
        } else {
            stack.pop();
        }
    }
    isPlaying = true; // Maze complete
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw cells (walls)
    for (let r = 0; r < window.rows; r++) {
        for (let c = 0; c < window.cols; c++) {
            grid[r][c].draw();
        }
    }

    // Draw Goal (Honey)
    if (goalCell) {
        ctx.font = `${window.r * 1.5}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🍯', goalCell.x, goalCell.y);
    }

    // Draw Player (Bee)
    if (playerCell) {
        ctx.font = `${window.r * 1.5}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🐝', playerCell.x, playerCell.y);
    }
}

function initGame() {
    winOverlay.classList.add('hidden');
    setupGrid();
    generateMazeIterative();
    draw();
}

// Q:TL(0), W:TR(1), D:R(2), S:BR(3), A:BL(4), E:L(5) -> standard hexagon layout requested
const KEY_MAP = {
    'q': 0, // TopLeft
    'w': 1, // TopRight
    'e': 2, // Right
    'd': 3, // BottomRight
    's': 4, // BottomLeft
    'a': 5  // Left
};

window.addEventListener('keydown', (e) => {
    if (!isPlaying) return;
    
    const key = e.key.toLowerCase();
    if (KEY_MAP[key] !== undefined) {
        const dir = KEY_MAP[key];
        
        // Check if wall is open
        if (!playerCell.walls[dir]) {
            // Get neighbor in that direction
            const neighbors = playerCell.getNeighbors();
            const target = neighbors.find(n => n.dir === dir);
            
            if (target) {
                playerCell = target.cell;
                draw();
                
                // Check win
                if (playerCell === goalCell) {
                    isPlaying = false;
                    winOverlay.classList.remove('hidden');
                }
            }
        }
    }
});

restartBtn.addEventListener('click', initGame);
playAgainBtn.addEventListener('click', initGame);

// Start game
initGame();
