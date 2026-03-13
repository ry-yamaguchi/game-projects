// Isolated hexagon test
class HexCell {
    constructor(c, r) {
        this.c = c;
        this.r = r;
    }
    getNeighbors(cols, rows) {
        let neighbors = [];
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

            if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
                neighbors.push({ c: nc, r: nr, dir: i });
            }
        }
        return neighbors;
    }
}

const cell00 = new HexCell(0,0);
console.log("0,0 neighbors:", cell00.getNeighbors(5,5));
// Expect: [0, -1] -> no, [1,0] -> 1,0, [0,1] -> 0,1, [-1,1]->no, [-1,0]->no
// Actually for pointy top odd-r:
// Even row: TL(-1,-1), TR(0,-1), R(1,0), BR(0,1), BL(-1, 1), L(-1, 0)
// For (0,0):
// TL: (-1,-1) -> out
// TR: (0, -1) -> out
// R: (1, 0) -> OK (1,0)
// BR: (0, 1) -> OK (0,1)
// BL: (-1, 1) -> out
// L: (-1, 0) -> out
// Wait! Is BR (0,1)? Let's visualize:
//    0,0   1,0   2,0
//       0,1   1,1   2,1
//    0,2   1,2   2,2
// Neighbors of 0,0:
// TR: None. R: 1,0. BR: 0,1. BL: (-1,1)... Wait! 
// If row 1 is shifted RIGHT, then 0,1 is to the RIGHT of 0,0.
// So 0,0 is above the space between 0,1 and -1,1.
// So BL of 0,0 should be -1,1. BR of 0,0 should be 0,1.
// This means deltas for even row (e.g. 0):
// BL: dc=-1, dr=1. BR: dc=0, dr=1.
// TR: dc=0, dr=-1. TL: dc=-1, dr=-1.
// R: dc=1, dr=0. L: dc=-1, dr=0.
// This aligns with RedBlobGames' Odd-R Pointy Top layout!
// EVEN row (y%2 == 0):
// L: (-1, 0), R: (+1, 0)
// UL: (-1, -1), UR: (0, -1)
// DL: (-1, +1), DR: (0, +1) -> BL and BR
// My code has:
// Even row (r%2 == 0): [-1, -1] (TL), [0, -1] (TR), [1, 0] (R), [0, 1] (BR), [-1, 1] (BL), [-1, 0] (L)
// YES it matches!

// ODD row (y%2 == 1), e.g., 0,1:
// L: (-1, 0), R: (+1, 0)
// UL: (0, -1), UR: (+1, -1)
// DL: (0, +1), DR: (+1, +1)
// My code has:
// Odd row (r%2 == 1): [0, -1](TL), [1, -1](TR), [1, 0](R), [1, 1](BR), [0, 1](BL), [-1, 0](L)
// Matches perfectly!

console.log("Odd R match:", new HexCell(1,1).getNeighbors(5,5));

