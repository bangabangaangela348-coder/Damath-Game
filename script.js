const canvas = document.getElementById('damathCanvas');
const ctx = canvas.getContext('2d');

const BOARD_SIZE = 8;
const CELL_COUNT = 520; // Canvas dimensions pixels width/height
canvas.width = CELL_COUNT;
canvas.height = CELL_COUNT;
const TILE = CELL_COUNT / BOARD_SIZE;

// Game State Values
let playerScore = 0;
let computerScore = 0;
let currentTurn = 'player'; // 'player' or 'computer'
let selectedChip = null;
let validMoves = [];

// Matrix layout mapping the traditional arithmetic operations on valid squares
const operationsGrid = [
    [ null, '-',  null, '+',  null, '×',  null, '÷' ],
    [ '÷',  null, '×',  null, '+',  null, '-',  null ],
    [ null, '+',  null, '-',  null, '÷',  null, '×' ],
    [ '×',  null, '÷',  null, '-',  null, '+',  null ],
    [ null, '-',  null, '+',  null, '×',  null, '÷' ],
    [ '÷',  null, '×',  null, '+',  null, '-',  null ],
    [ null, '+',  null, '-',  null, '÷',  null, '×' ],
    [ '×',  null, '÷',  null, '-',  null, '+',  null ]
];

// Initialize board state matrices 
// Player chips (Blue, Positive values) sit at rows 5, 6, 7
// Computer chips (Red, Negative values) sit at rows 0, 1, 2
let board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));

function initChips() {
    board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
    
    // Computer Chips (-1 to -4 distribution)
    let compValues = [-1, -2, -3, -4, -4, -3, -2, -1];
    let cIdx = 0;
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if ((r + c) % 2 === 1) {
                board[r][c] = { team: 'computer', value: compValues[cIdx++], isKing: false };
            }
        }
    }

    // Player Chips (1 to 4 distribution)
    let playValues = [1, 2, 3, 4, 4, 3, 2, 1];
    let pIdx = 0;
    for (let r = 5; r < 8; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if ((r + c) % 2 === 1) {
                board[r][c] = { team: 'player', value: playValues[pIdx++], isKing: false };
            }
        }
    }
}

// Check for jumps (captures) vs simple steps
function getMovesForPiece(r, c) {
    const piece = board[r][c];
    if (!piece) return [];
    
    let moves = [];
    // Movement directions matrix
    let directions = [];
    if (piece.team === 'player' || piece.isKing) directions.push({dr: -1, dc: -1}, {dr: -1, dc: 1});
    if (piece.team === 'computer' || piece.isKing) directions.push({dr: 1, dc: -1}, {dr: 1, dc: 1});

    // Step moves & Jump captures checks
    directions.forEach(d => {
        let targetR = r + d.dr;
        let targetC = c + d.dc;

        if (targetR >= 0 && targetR < BOARD_SIZE && targetC >= 0 && targetC < BOARD_SIZE) {
            let directTarget = board[targetR][targetC];
            if (!directTarget) {
                moves.push({ r: targetR, c: targetC, type: 'step' });
            } else if (directTarget.team !== piece.team) {
                // Check if space behind target is clear to execute jump logic
                let jumpR = targetR + d.dr;
                let jumpC = targetC + d.dc;
                if (jumpR >= 0 && jumpR < BOARD_SIZE && jumpC >= 0 && jumpC < BOARD_SIZE) {
                    if (!board[jumpR][jumpC]) {
                        moves.push({ r: jumpR, c: jumpC, type: 'jump', capR: targetR, capC: targetC });
                    }
                }
            }
        }
    });
    return moves;
}

// Look across whole team to see if mandatory jumps exist
function teamHasJumps(team) {
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] && board[r][c].team === team) {
                let moves = getMovesForPiece(r, c);
                if (moves.some(m => m.type === 'jump')) return true;
            }
        }
    }
    return false;
}

// User Interaction Canvas Handler
canvas.addEventListener('mousedown', (e) => {
    if (currentTurn !== 'player' || isGameOver()) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const col = Math.floor(clickX / TILE);
    const row = Math.floor(clickY / TILE);

    // If clicked on an active valid move highlight destination
    let matchedMove = validMoves.find(m => m.r === row && m.c === col);
    if (matchedMove) {
        executeMove(selectedChip.r, selectedChip.c, matchedMove);
        selectedChip = null;
        validMoves = [];
        drawBoard();
        
        if (!isGameOver()) {
            currentTurn = 'computer';
            document.getElementById('turn-indicator').innerText = "Computer Thinking...";
            document.getElementById('turn-indicator').style.background = "#e84118";
            setTimeout(runComputerAI, 900);
        }
        return;
    }

    // Select custom piece
    if (board[row][col] && board[row][col].team === 'player') {
        let allMoves = getMovesForPiece(row, col);
        let mandatoryJumpExists = teamHasJumps('player');

        if (mandatoryJumpExists) {
            validMoves = allMoves.filter(m => m.type === 'jump');
            document.getElementById('game-status').innerText = "Mandatory rule: You must execute an available capture jump!";
        } else {
            validMoves = allMoves;
            document.getElementById('game-status').innerText = "Make your strategic move.";
        }
        selectedChip = { r: row, c: col };
        drawBoard();
    }
});

function executeMove(fromR, fromC, move) {
    let activePiece = board[fromR][fromC];
    board[move.r][move.c] = activePiece;
    board[fromR][fromC] = null;

    // Promotion to King state
    if (activePiece.team === 'player' && move.r === 0) activePiece.isKing = true;
    if (activePiece.team === 'computer' && move.r === 7) activePiece.isKing = true;

    // Execute capture scoring math calculations
    if (move.type === 'jump') {
        let capturedPiece = board[move.capR][move.capC];
        let opSymbol = operationsGrid[move.r][move.c];
        
        let calculatedValue = calculateScore(activePiece.value, capturedPiece.value, opSymbol);
        if (activePiece.isKing) calculatedValue *= 2; // King double points rule

        if (activePiece.team === 'player') {
            playerScore += calculatedValue;
            document.getElementById('player-score').innerText = playerScore;
        } else {
            computerScore += calculatedValue;
            document.getElementById('computer-score').innerText = computerScore;
        }
        board[move.capR][move.capC] = null; // Remove captured piece
    }
}

function calculateScore(v1, v2, operation) {
    switch(operation) {
        case '+': return v1 + v2;
        case '-': return v1 - v2;
        case '×': return v1 * v2;
        case '÷': return v2 !== 0 ? Math.round(v1 / v2) : v1; // Safeguard division
        default: return 0;
    }
}

// Basic Automated Computer AI Mechanics
function runComputerAI() {
    if (isGameOver()) return;

    let jumpMoves = [];
    let stepMoves = [];

    // Gather all options currently present
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c] && board[r][c].team === 'computer') {
                let pieceMoves = getMovesForPiece(r, c);
                pieceMoves.forEach(m => {
                    let fullMoveObj = { fromR: r, fromC: c, details: m };
                    if (m.type === 'jump') jumpMoves.push(fullMoveObj);
                    else stepMoves.push(fullMoveObj);
                });
            }
        }
    }

    // Capture priority rule loop logic
    let choice = null;
    if (jumpMoves.length > 0) {
        choice = jumpMoves[Math.floor(Math.random() * jumpMoves.length)];
    } else if (stepMoves.length > 0) {
        choice = stepMoves[Math.floor(Math.random() * stepMoves.length)];
    }

    if (choice) {
        executeMove(choice.fromR, choice.fromC, choice.details);
    }

    currentTurn = 'player';
    document.getElementById('turn-indicator').innerText = "Your Turn";
    document.getElementById('turn-indicator').style.background = "#f1c40f";
    drawBoard();
    
    checkGameEnding();
}

function isGameOver() {
    let playerPieces = 0, computerPieces = 0;
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (board[r][c]) {
                if (board[r][c].team === 'player') playerPieces++;
                if (board[r][c].team === 'computer') computerPieces++;
            }
        }
    }
    return playerPieces === 0 || computerPieces === 0;
}

function checkGameEnding() {
    if (isGameOver()) {
        let winnerMsg = "Match Concluded!\n";
        if (playerScore > computerScore) winnerMsg += "🎉 Brilliant work! You won the Damath match!";
        else if (computerScore > playerScore) winnerMsg += "🤖 The computer won this round. Try again to practice your integers!";
        else winnerMsg += "🤝 It's a calculation draw!";
        alert(winnerMsg);
    }
}

// Rendering graphics engine
function drawBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            // Alternate tile background coloring standard
            let isPlayableSquare = (r + c) % 2 === 1;
            ctx.fillStyle = isPlayableSquare ? "#1e272e" : "#dcdde1";
            ctx.fillRect(c * TILE, r * TILE, TILE, TILE);

            // Draw operational labels onto dark layout cells
            if (isPlayableSquare && operationsGrid[r][c]) {
                ctx.fillStyle = "rgba(46, 204, 113, 0.4)"; // Faint green for math boxes
                ctx.fillRect(c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4);

                ctx.fillStyle = "#fff";
                ctx.font = "bold 16px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(operationsGrid[r][c], c * TILE + TILE / 2, r * TILE + TILE / 2);
            }

            // Draw Chips
            let chip = board[r][c];
            if (chip) {
                let centerX = c * TILE + TILE / 2;
                let centerY = r * TILE + TILE / 2;
                let radius = TILE * 0.38;

                // Base Outer Glow
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
                ctx.fillStyle = chip.team === 'player' ? "#0097e6" : "#c23616";
                ctx.fill();
                ctx.lineWidth = 3;
                ctx.strokeStyle = chip.team === 'player' ? "#00a8ff" : "#e84118";
                ctx.stroke();

                // Distinctive King border marker ring
                if (chip.isKing) {
                    ctx.beginPath();
                    ctx.arc(centerX, centerY, radius - 6, 0, Math.PI * 2);
                    ctx.strokeStyle = "#f1c40f";
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }

                // Integer Value text inside chip center
                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 16px Arial";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                let displayText = chip.value > 0 ? `+${chip.value}` : `${chip.value}`;
                if (chip.isKing) displayText += "👑";
                ctx.fillText(displayText, centerX, centerY);
            }
        }
    }

    // Draw Selected chip visual highlight indicators
    if (selectedChip) {
        ctx.strokeStyle = "#f1c40f";
        ctx.lineWidth = 4;
        ctx.strokeRect(selectedChip.c * TILE, selectedChip.r * TILE, TILE, TILE);
    }

    // Render Move Option Destination Dots (Yellow Indicators)
    validMoves.forEach(m => {
        ctx.beginPath();
        ctx.arc(m.c * TILE + TILE / 2, m.r * TILE + TILE / 2, 8, 0, Math.PI * 2);
        ctx.fillStyle = "#f1c40f";
        ctx.fill();
    });
}

function resetGame() {
    playerScore = 0;
    computerScore = 0;
    currentTurn = 'player';
    selectedChip = null;
    validMoves = [];
    document.getElementById('player-score').innerText = "0";
    document.getElementById('computer-score').innerText = "0";
    document.getElementById('turn-indicator').innerText = "Your Turn";
    document.getElementById('turn-indicator').style.background = "#f1c40f";
    document.getElementById('game-status').innerText = "Click a blue chip to start.";
    initChips();
    drawBoard();
}

// Initial Kickoff runtime setup
initChips();
drawBoard();