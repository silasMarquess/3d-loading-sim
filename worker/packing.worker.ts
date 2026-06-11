import { computePacking, PackingOptions, PackingResult, Vehicle, ClientMapData, ClientItems, Product } from "../lib/packing/engine";

export type PackingWorkerInput = {
  vehicle: Vehicle;
  routeClients: ClientMapData[];
  clientItems: ClientItems;
  products: Product[];
  iterations?: number;
};

export type PackingWorkerMessage = 
  | { type: "progress"; percent: number; currentBestOccupancy: number; currentBestUnfit: number }
  | { type: "done"; result: PackingResult };

// Helper to generate a random number within a range
function randInRange(min: number, max: number) {
  return min + Math.random() * (max - min);
}

// In Next.js App Router with Webpack/Turbopack, self is available for Web Workers
self.addEventListener("message", (event: MessageEvent<PackingWorkerInput>) => {
  const { vehicle, routeClients, clientItems, products, iterations = 100 } = event.data;

  let bestResult: PackingResult | null = null;
  let bestScore = -Infinity; // We want to maximize this score

  // Score function for a result:
  // Primary goal: Minimize unfit items.
  // Secondary goal: Maximize occupancy volume.
  const evaluateResult = (res: PackingResult) => {
    // Large penalty for unfit items
    return -res.unfit.length * 1000000 + res.occupancy;
  };

  for (let i = 0; i < iterations; i++) {
    let options: PackingOptions = {};

    if (i === 0) {
      // Iteration 0: Baseline standard greedy (no shuffle, standard weights)
      options = {
        shuffleItems: false,
        weights: { cy_ph: 1100, pw: 1010, cz: 1000 }
      };
    } else {
      // Iteration 1 to N: Monte Carlo variations
      // We randomly perturb the weights by up to ±20% to discover new stacking strategies
      options = {
        shuffleItems: true, // Allow swapping order of boxes
        weights: {
          cy_ph: randInRange(900, 1300), 
          pw: randInRange(800, 1200),
          cz: randInRange(800, 1200)
        }
      };
    }

    try {
      // Run the simulation
      const result = computePacking(vehicle, routeClients, clientItems, products, options);
      const score = evaluateResult(result);

      if (bestResult === null || score > bestScore) {
        bestResult = result;
        bestScore = score;
      }
    } catch (err) {
      console.error("Simulation iteration failed", err);
    }

    // Report progress every 5 iterations to avoid spamming postMessage
    if (i % 5 === 0 || i === iterations - 1) {
      self.postMessage({
        type: "progress",
        percent: Math.round(((i + 1) / iterations) * 100),
        currentBestOccupancy: bestResult?.occupancy || 0,
        currentBestUnfit: bestResult?.unfit.length || 0,
      } as PackingWorkerMessage);
    }
  }

  // Done! Send back the best result found
  if (bestResult) {
    self.postMessage({ type: "done", result: bestResult } as PackingWorkerMessage);
  }
});
