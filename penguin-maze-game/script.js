document.addEventListener("DOMContentLoaded", () => {
    const boardElement = document.getElementById("game-board");
    const scoreElement = document.getElementById("score");
    const overlay = document.getElementById("message-overlay");
    const endScoreElement = document.getElementById("end-score");
    const restartBtn = document.getElementById("restart-btn");

    // Constants for entities
    const EMPTY = 0;
    const WALL = 1;
    const FISH = 2;
    const GOAL = 3;

    // Emoticons
    const EMOJI_PENGUIN = "🐧";
    const EMOJI_FISH = "🐟";
    const EMOJI_GOAL = "🏁";

    // Initial level map
    const initialMap = [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 1, 2, 0, 0, 2, 1],
        [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
        [1, 2, 1, 0, 0, 0, 0, 1, 0, 1],
        [1, 0, 1, 1, 1, 1, 0, 1, 0, 1],
        [1, 0, 0, 0, 0, 1, 0, 0, 0, 1],
        [1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
        [1, 2, 0, 0, 0, 2, 0, 1, 0, 1],
        [1, 0, 1, 1, 1, 1, 0, 1, 3, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    ];

    let currentMap = [];
    let playerPos = { r: 1, c: 1 };
    let score = 0;
    let playing = true;

    function initGame() {
        // Clone the map to allow restarting
        currentMap = initialMap.map(row => [...row]);
        playerPos = { r: 1, c: 1 };
        score = 0;
        playing = true;
        updateScore();
        overlay.classList.add("hidden");
        drawBoard();
    }

    function drawBoard() {
        boardElement.innerHTML = "";
        
        for (let r = 0; r < currentMap.length; r++) {
            for (let c = 0; c < currentMap[r].length; c++) {
                const cellVal = currentMap[r][c];
                const cellDiv = document.createElement("div");
                cellDiv.classList.add("cell");
                
                if (r === playerPos.r && c === playerPos.c) {
                    cellDiv.classList.add("penguin");
                    cellDiv.textContent = EMOJI_PENGUIN;
                } else if (cellVal === WALL) {
                    cellDiv.classList.add("wall");
                } else if (cellVal === FISH) {
                    cellDiv.classList.add("fish");
                    cellDiv.textContent = EMOJI_FISH;
                } else if (cellVal === GOAL) {
                    cellDiv.classList.add("goal");
                    cellDiv.textContent = EMOJI_GOAL;
                }

                boardElement.appendChild(cellDiv);
            }
        }
    }

    function updateScore() {
        scoreElement.textContent = score;
    }

    function movePlayer(dr, dc) {
        if (!playing) return;

        const newR = playerPos.r + dr;
        const newC = playerPos.c + dc;

        // Check bounds and walls
        if (newR >= 0 && newR < currentMap.length && 
            newC >= 0 && newC < currentMap[0].length &&
            currentMap[newR][newC] !== WALL) {
            
            playerPos.r = newR;
            playerPos.c = newC;

            const targetCell = currentMap[newR][newC];
            
            // Check collectable
            if (targetCell === FISH) {
                score++;
                currentMap[newR][newC] = EMPTY; // Remove fish
                updateScore();
            }

            // Check goal
            if (targetCell === GOAL) {
                playing = false;
                showEndScreen();
            }

            drawBoard();
        }
    }

    function showEndScreen() {
        endScoreElement.textContent = `集めた魚: ${score}匹`;
        overlay.classList.remove("hidden");
    }

    // Controls
    window.addEventListener("keydown", (e) => {
        if (!playing) return;

        // Prevent default scrolling when using arrows
        if(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)){
            e.preventDefault();
        }

        switch(e.key) {
            case "ArrowUp":
            case "w":
            case "W":
                movePlayer(-1, 0);
                break;
            case "ArrowDown":
            case "s":
            case "S":
                movePlayer(1, 0);
                break;
            case "ArrowLeft":
            case "a":
            case "A":
                movePlayer(0, -1);
                break;
            case "ArrowRight":
            case "d":
            case "D":
                movePlayer(0, 1);
                break;
        }
    });

    restartBtn.addEventListener("click", initGame);

    // Initial setup
    initGame();
});
